import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import type { BookingConfirmation } from "../src/bookings";
import { EMAIL_MAX_ATTEMPTS, backoffCeilingMs } from "../src/emailDeliveries";
import { api, components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { STALLED_AFTER_MS } from "./bookingEmailMachine";
import { NOTIFY_ADMINS_WITHIN_MS } from "./bookingMachine";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  payBooking,
  registerComponents,
  resendComponentEmailId,
  saveDemoSeller,
  signedInUser,
} from "./test.setup";

/**
 * A booking's emails, from the confirmation's first attempt once Swish
 * reports it paid to the retries in the background: one test per way the
 * first attempt can end (backend README, Emails). Resend is a stubbed
 * `fetch`: nothing is sent. Swish is the fake (`SWISH_API_URL=fake`), and a
 * booking is paid by `payBooking`.
 */

type StartArgs = FunctionArgs<typeof api.bookings.start>;

/** One call to Resend: who it was for, and its idempotency key. */
type Send = { key: string | null; to: string };

/**
 * A production backend on 12 January 2027 whose Resend answers `reply` for
 * each send (`fetch` stubbed), with fake timers and the logs captured
 * (`errors`: `console.error`, which convex-test also writes a failed
 * scheduled function to, i.e. what reaches Sentry; `warnings`: `console.warn`).
 */
function setup(reply: (to: string) => Response) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  // Production refuses the development key; any other 32 bytes will do.
  vi.stubEnv("PERSONAL_DATA_KEY", btoa("p".repeat(32)));
  const log: Array<Send> = [];
  const sends = vi.fn<typeof fetch>(async (_url, init) => {
    const body: { to: Array<string> } = JSON.parse(String(init?.body));
    const to = body.to[0] ?? "";
    log.push({ key: new Headers(init?.headers).get("Idempotency-Key"), to });
    return reply(to);
  });
  vi.stubGlobal("fetch", sends);
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
  const infos = vi.spyOn(console, "log").mockImplementation(() => {});
  // The backoff's jitter at its middle, so no retry lands within the seconds `runDueNow` runs.
  const jitter = vi.spyOn(Math, "random").mockReturnValue(0.5);
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ errors, infos, log, sends, t, warnings }, () => {
    errors.mockRestore();
    warnings.mockRestore();
    infos.mockRestore();
    jitter.mockRestore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

function accepted(id: string) {
  return Response.json({ id });
}

/** What Resend answers for an address it won't send to (`422 validation_error` about `to`). */
function invalidTo() {
  return Response.json(
    {
      message:
        "Invalid `to` field. The email address needs to follow the `email@example.com` or `Name <email@example.com>` format.",
      name: "validation_error",
      statusCode: 422,
    },
    { status: 422 },
  );
}

/** What Resend answered on 2026-12-17 while the domain's records weren't verified. */
function domainNotVerified() {
  return Response.json(
    { message: "The strongbysofie.se domain is not verified.", name: "validation_error" },
    { status: 403 },
  );
}

function unavailable() {
  return Response.json(
    { message: "Service unavailable", name: "internal_server_error" },
    { status: 503 },
  );
}

type OpenCourse = { admin: Awaited<ReturnType<typeof signedInUser>>; courseId: string };

/** An open course, with the seller's Swish number saved so it can be booked and paid. */
async function openCourse(t: TestConvex, spotsPerSession: number | null): Promise<OpenCourse> {
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await saveDemoSeller(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: {
      kind: "tjejtraning",
      prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      slug: null,
      spotsPerSession,
      startDate: "2027-01-19",
      status: "open",
      summary: { en: "Six weeks.", sv: "Sex veckor." },
      title: { en: "Women's muay thai", sv: "Tjejpasset" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
  });
  return { admin, courseId };
}

function startArgs(courseId: string, email = "anna@example.com"): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      contact: { email, kind: "email" },
      firstName: "Anna",
      lastName: "Andersson",
      // From Skatteverket's published test numbers; nobody's.
      personalNumber: "18900101-9802",
    },
    sessionIds: ["tue"],
  };
}

async function rows(t: TestConvex) {
  return await t.run(async (ctx) => ({
    bookings: await ctx.db.query("bookings").collect(),
    // Each email's state flattened beside it, with its kind as `status`, to compare at a glance.
    deliveries: (await ctx.db.query("bookingEmails").collect()).map((row) => ({
      _id: row._id,
      ...row.state,
      kind: row.kind,
      status: row.state.kind,
      to: row.to,
    })),
  }));
}

async function confirmationRow(t: TestConvex) {
  const row = (await rows(t)).deliveries.find((delivery) => delivery.kind === "confirmation");
  if (!row) {
    throw new Error("expected the confirmation");
  }
  return row;
}

/**
 * Books (`bookings.start`), pays it as Swish reports it (`payBooking`), then
 * runs the confirmation's first attempt, which the paid booking's page waits for.
 */
async function book(t: TestConvex, args: StartArgs) {
  const booked = await bookedOf(t.mutation(api.bookings.start, args));
  await payBooking(t, booked.reference);
  await runDueNow(t);
  return booked;
}

/**
 * A booking from before Swish payments (legacy `reserved`), which Sofie
 * invoices by hand and marks paid (`bookings.markPaid`, which sends the
 * receipt email). No new booking ends there, so it is made through `start`
 * and its state written straight in, as the seed writes its legacy bookings
 * (`seed.ts`); its confirmation and the admins' notice went long ago.
 */
async function bookInvoiced(
  t: TestConvex,
  args: StartArgs,
): Promise<{ booked: BookingConfirmation; bookingId: Id<"bookings"> }> {
  const booked = await bookedOf(t.mutation(api.bookings.start, args));
  const bookingId = await t.run(async (ctx) => {
    const row = await ctx.db
      .query("bookings")
      .withIndex("by_reference", (q) => q.eq("reference", booked.reference))
      .unique();
    if (!row) {
      throw new Error("expected the booking");
    }
    await ctx.db.patch("bookings", row._id, {
      adminNoticeState: { at: row.createdAt, kind: "sent" },
      state: { kind: "reserved", since: row.createdAt },
    });
    return row._id;
  });
  return { booked, bookingId };
}

/** Where the booking's latest confirmation stands, as its page shows it; `null` without an email. */
async function confirmationOnPage(t: TestConvex, token: string) {
  const contact = (await t.query(api.bookings.byToken, { token }))?.participant.contact;
  return contact?.kind === "email" ? contact.confirmation : null;
}

/** A log line's sentence, as Sentry Logs shows it. */
const logMessage = z.object({ message: z.string() });

/** What reaches Sentry Logs as an error: the sentences of the error-level log lines. */
function reported(errors: ReturnType<typeof setup>["errors"]) {
  return errors.mock.calls.flatMap(([, details]) => {
    const parsed = logMessage.safeParse(details);
    return parsed.success ? [parsed.data.message] : [];
  });
}

/** What `booking.email_retrying` logs about the wait. */
const retryingLog = z.object({ retryInMs: z.number() });

/** The waits before each retry, as `booking.email_retrying` logged them. */
function retryWaits(warnings: ReturnType<typeof setup>["warnings"]) {
  return warnings.mock.calls.flatMap(([message, details]) =>
    message === "booking.email_retrying" ? [retryingLog.parse(details).retryInMs] : [],
  );
}

/**
 * Runs everything scheduled, the machine's timers included, one due time
 * after the next (`advanceTime`), until two days on: past every retry.
 */
async function runAll(t: TestConvex) {
  await advanceTime(t, 2 * 24 * 60 * 60_000);
}

/** The longest wait after failed attempt `attempts`: the jitter picks below it. */
function ceiling(attempts: number) {
  return backoffCeilingMs(attempts);
}

/** How long a `retrying` row waits before its next attempt. */
function waitOf(row: { readonly at: number; readonly nextAt?: number }) {
  return (row.nextAt ?? Number.NaN) - row.at;
}

/** Runs what is due now (zero-delay jobs and what they schedule at once), but no retry. */
async function runDueNow(t: TestConvex) {
  for (let round = 0; round < 3; round += 1) {
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
  }
}

/** Everything logged and reported, to check no address, personnummer or link is in it. */
function everythingLogged(env: ReturnType<typeof setup>) {
  return JSON.stringify([
    env.errors.mock.calls.map((call) =>
      call.map((part) => (part instanceof Error ? part.message : part)),
    ),
    env.warnings.mock.calls,
  ]);
}

test("accepted: the booking is answered, Resend's id kept, once, under the booking's idempotency key", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  // Nothing is emailed before it is paid: no confirmation yet.
  const page = async () => await confirmationOnPage(t, booked.accessToken);
  expect(await page()).toBe("unknown");
  expect((await rows(t)).deliveries).toEqual([]);
  // Paid: the booking's page follows the first attempt, which is scheduled at once.
  await payBooking(t, booked.reference);
  expect(await page()).toBe("sending");
  expect(env.log).toEqual([]);
  await runDueNow(t);
  // Resend took it: not "delivered" until a webhook says it arrived.
  expect(await page()).toBe("accepted");

  const [booking] = (await rows(t)).bookings;
  const confirmation = await confirmationRow(t);
  expect(env.log[0]).toEqual({
    key: `${booking?._id}:confirmation:${confirmation._id}`,
    to: "anna@example.com",
  });
  expect(confirmation).toMatchObject({ attempts: 1, resendId: "re_anna", status: "accepted" });
  // The confirmation carries the receipt Swish's payment issued.
  const [, sent] = env.sends.mock.calls[0] ?? [];
  expect(String(sent?.body)).toContain("SBS-2027-0001");

  // The Resend component has it too, sent, under Resend's id.
  const ledger = await t.query(components.resend.lib.get, {
    emailId: await resendComponentEmailId(t, "re_anna"),
  });
  expect(ledger).toMatchObject({ resendId: "re_anna", status: "sent", to: ["anna@example.com"] });

  // No webhook says it arrived (as on a preview): after 2 minutes it counts as sent, and Sofie
  // hears of it 15 minutes after it was paid all the same, once, under its own key.
  await runDueNow(t);
  expect((await rows(t)).deliveries.map((row) => row.kind)).toEqual(["confirmation"]);
  await runAll(t);
  const notification = (await rows(t)).deliveries.find((row) => row.kind === "notification");
  expect(env.log.map((send) => send.key)).toEqual([
    `${booking?._id}:confirmation:${confirmation._id}`,
    `${booking?._id}:notification:${notification?._id}`,
  ]);
  const [card] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(card?.emails.map((email) => [email.kind, email.status, email.attempts])).toEqual([
    ["confirmation", "silent", 1],
    ["notification", "silent", 1],
  ]);
  expect((await rows(t)).bookings).toHaveLength(1);
  // A Swish-paid booking's receipt is in its confirmation: no receipt email of its own.
  expect((await rows(t)).deliveries.map((row) => row.kind)).toEqual([
    "confirmation",
    "notification",
  ]);
  // Only the silent webhook (none here) is logged as an error.
  expect(env.errors.mock.calls.map(([line]) => line)).toEqual([
    "email.webhook_silent",
    "email.webhook_silent",
  ]);
});

test("refused address: the booking stands, its page offers to fix it, and a new address gets a fresh confirmation", async () => {
  await using env = setup((to) => {
    if (to === "anna..andersson@example.com") {
      return invalidTo();
    }
    return accepted(to === "anna@example.com" ? "re_anna" : "re_sofie");
  });
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, 1);

  const booked = await book(t, startArgs(courseId, "anna..andersson@example.com"));
  const page = async () => await t.query(api.bookings.byToken, { token: booked.accessToken });
  const onPage = async () => await confirmationOnPage(t, booked.accessToken);
  expect(await onPage()).toBe("undelivered");
  // Paid all the same: the page says booked, and offers another address.
  expect(await page()).toMatchObject({ canGiveEmail: true, state: { kind: "paid" } });
  expect(await confirmationRow(t)).toMatchObject({ handledAt: null, status: "rejected" });
  // Someone's typo, not an incident: a warning, nothing for Sentry, no address in either.
  expect(reported(env.errors)).toEqual([]);
  expect(env.warnings).toHaveBeenCalledWith(
    "booking.email_undeliverable",
    expect.objectContaining({ email: "confirmation", reference: booked.reference }),
  );

  const give = async (email: string) =>
    await t.mutation(api.bookings.giveEmail, { email, token: booked.accessToken });
  expect(await give("not an address")).toEqual({ outcome: "rejected", problem: "EMAIL_INVALID" });
  expect(await give(" Anna@Example.com ")).toEqual({ outcome: "given" });
  await runDueNow(t);

  // A fresh confirmation, under a key of its own, to the new address; the old problem is handled.
  const [bookingRow] = (await rows(t)).bookings;
  expect(bookingRow?.participant.contact).toEqual({ email: "anna@example.com", kind: "email" });
  expect(
    env.log
      .filter((send) => send.key?.includes(":confirmation"))
      .map((send) => [send.key, send.to]),
  ).toEqual(
    (await rows(t)).deliveries
      .filter((row) => row.kind === "confirmation")
      .map((row) => [`${bookingRow?._id}:confirmation:${row._id}`, row.to]),
  );

  expect(
    (await rows(t)).deliveries
      .filter((row) => row.kind === "confirmation")
      .map((row) => [row.status, row.to]),
  ).toEqual([
    ["rejected", "anna..andersson@example.com"],
    ["accepted", "anna@example.com"],
  ]);
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([]);
  expect(await onPage()).toBe("accepted");
  expect((await page())?.canGiveEmail).toBe(false);
  // On its way, so there is nothing to fix any more.
  expect(await give("anna@example.org")).toEqual({ outcome: "rejected", problem: "NOT_NEEDED" });

  // Delivered: booked on its page. The admins heard of the booking when the first confirmation
  // failed (saying so); never a second email.
  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_anna",
    status: "delivered",
    statusAt: Date.now(),
  });
  expect(await onPage()).toBe("delivered");
  await runAll(t);
  const notifications = env.sends.mock.calls.flatMap(([, init]) => {
    const body: { text: string; to: Array<string> } = JSON.parse(String(init?.body));
    return body.to[0] === "sofie@example.com" ? [body.text] : [];
  });
  expect(notifications).toHaveLength(1);
  expect(notifications[0]).toContain("Bekräftelsen kom inte fram till anna..andersson@example.com");
  expect(env.infos).toHaveBeenCalledWith("booking.email_given", {
    reference: booked.reference,
  });
  expect(env.infos).toHaveBeenCalledWith(
    "booking.confirmation_settled",
    expect.objectContaining({ outcome: "delivered", reference: booked.reference }),
  );
  expect(everythingLogged(env)).not.toContain("anna..andersson@example.com");
});

test("giving another address: only by the booking's token, only while it didn't arrive, three times an hour", async () => {
  await using env = setup(() => invalidTo());
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  const booked = await book(t, startArgs(courseId));
  const change = async (email: string, token = booked.accessToken) =>
    await t.mutation(api.bookings.giveEmail, { email, token });

  expect(await change("anna@example.org", "x".repeat(22))).toEqual({
    outcome: "rejected",
    problem: "NOT_FOUND",
  });
  for (const email of ["a@example.org", "b@example.org", "c@example.org"]) {
    expect(await change(email)).toEqual({ outcome: "given" });
    // Each is refused too, so the page offers to fix it again.
    await runDueNow(t);
  }
  expect(await change("d@example.org")).toEqual({
    outcome: "rejected",
    problem: "TOO_MANY_ATTEMPTS",
  });
  vi.advanceTimersByTime(60 * 60_000);
  expect(await change("d@example.org")).toEqual({ outcome: "given" });
});

test("the admins hear of a paid booking when its confirmation settles, or 15 minutes after it was paid at the latest, once, saying where it is", async () => {
  await using env = setup((to) =>
    to === "sofie@example.com" ? accepted("re_sofie") : accepted("re_anna"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  const notifications = () =>
    env.sends.mock.calls.flatMap(([, init]) => {
      const body: { text: string; to: Array<string> } = JSON.parse(String(init?.body));
      return body.to[0] === "sofie@example.com" ? [body.text] : [];
    });

  // A bounce settles it: at once, saying it didn't arrive.
  const bounced = await book(t, startArgs(courseId));
  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: "Permanent/General: The recipient's mail server rejected it.",
    resendId: "re_anna",
    status: "bounced",
    statusAt: Date.now(),
  });
  expect(await confirmationOnPage(t, bounced.accessToken)).toBe("undelivered");
  await runDueNow(t);
  expect(notifications()).toHaveLength(1);
  expect(notifications()[0]).toContain("Bekräftelsen kom inte fram till anna@example.com");
  expect(env.infos).toHaveBeenCalledWith(
    "booking.confirmation_settled",
    expect.objectContaining({ outcome: "bounced", reference: bounced.reference }),
  );
  // Its 15-minute fallback finds it notified: no second email.
  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS);
  expect(notifications()).toHaveLength(1);
});

test("a booking without an email: nothing to the participant, and the admins hear of it as soon as it is paid", async () => {
  await using env = setup(() => accepted("re_sofie"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  const args = startArgs(courseId);
  const booked = await bookedOf(
    t.mutation(api.bookings.start, {
      ...args,
      participant: { ...args.participant, contact: { kind: "none" } },
    }),
  );
  // Not paid yet: the admins hear of nothing.
  await runDueNow(t);
  expect((await rows(t)).deliveries).toEqual([]);

  await payBooking(t, booked.reference);
  await runDueNow(t);
  expect((await rows(t)).deliveries.map((row) => [row.kind, row.to])).toEqual([
    ["notification", "sofie@example.com"],
  ]);
  expect(env.log.map((send) => send.to)).toEqual(["sofie@example.com"]);
  // Its page shows it booked, with no confirmation to follow, and offers to give an email.
  expect(await t.query(api.bookings.byToken, { token: booked.accessToken })).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { kind: "none" } },
    state: { kind: "paid", receiptNumber: "SBS-2027-0001" },
  });
});

test("a confirmation still on its way 15 minutes after it was paid: the admins hear of it, saying so", async () => {
  await using env = setup((to) =>
    to === "sofie@example.com" ? accepted("re_sofie") : unavailable(),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));

  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS - 10_000);
  expect((await rows(t)).deliveries.map((row) => row.kind)).toEqual(["confirmation"]);
  await advanceTime(t, 20_000);
  await runDueNow(t);
  const notification = env.sends.mock.calls.flatMap(([, init]) => {
    const body: { text: string; to: Array<string> } = JSON.parse(String(init?.body));
    return body.to[0] === "sofie@example.com" ? [body.text] : [];
  });
  expect(notification).toHaveLength(1);
  expect(notification[0]).toContain("Bekräftelsen till anna@example.com skickas fortfarande.");
});

test("Resend down: the booking stands, its page says the confirmation comes shortly, and it goes on a retry", async () => {
  let up = false;
  await using env = setup((to) =>
    up || to !== "anna@example.com" ? accepted("re_anna") : unavailable(),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, 1);

  const booked = await book(t, startArgs(courseId));

  const before = await confirmationRow(t);
  expect(before).toMatchObject({
    attempts: 1,
    lastProblem: "Resend rejected the message (503): internal_server_error: Service unavailable",
    status: "retrying",
  });
  expect(waitOf(before)).toBeGreaterThanOrEqual(0);
  expect(waitOf(before)).toBeLessThanOrEqual(ceiling(1));
  expect(await confirmationOnPage(t, booked.accessToken)).toBe("retrying");
  const [card] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(card?.emails[0]).toMatchObject({ attempts: 1, kind: "confirmation", status: "retrying" });
  // Retrying isn't a problem yet: no to-do, and nothing for Sentry.
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([]);

  up = true;
  await runAll(t);

  expect(await confirmationRow(t)).toMatchObject({ attempts: 2, status: "silent" });
  // Both attempts carried the same key: had the first one gone after all, Resend wouldn't send it twice.
  const toAnna = env.log.filter((send) => send.to === "anna@example.com");
  expect(toAnna).toHaveLength(2);
  expect(new Set(toAnna.map((send) => send.key)).size).toBe(1);
  expect(retryWaits(env.warnings)).toEqual([waitOf(before)]);
  // Accepted, and no webhook here: after 2 minutes it reads as sent.
  expect(await confirmationOnPage(t, booked.accessToken)).toBe("sent");
  // The booking held its place throughout; the notification went too.
  expect((await rows(t)).bookings).toHaveLength(1);
  expect(reported(env.errors)).toEqual([]);
  expect(env.warnings.mock.calls.map(([message]) => message)).toEqual(["booking.email_retrying"]);
});

test("unreachable or timed out is retried the same way", async () => {
  let up = false;
  await using env = setup(() => {
    if (!up) {
      throw new TypeError("fetch failed");
    }
    return accepted("re_later");
  });
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, 1);

  await book(t, startArgs(courseId));
  expect(await confirmationRow(t)).toMatchObject({
    lastProblem: "Resend couldn't be reached (TypeError): fetch failed",
    status: "retrying",
  });
  up = true;
  await runAll(t);
  expect(await confirmationRow(t)).toMatchObject({ attempts: 2, status: "silent" });
  expect(reported(env.errors)).toEqual([]);
});

test("a rate limit (429) waits at least Resend's Retry-After", async () => {
  let limited = true;
  await using env = setup(() =>
    limited
      ? Response.json(
          { message: "Too many requests", name: "rate_limit_exceeded" },
          { headers: { "Retry-After": "20" }, status: 429 },
        )
      : accepted("re_anna"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);

  await book(t, startArgs(courseId));
  // Resend asked for 20 s: at least that, at most the first ceiling (30 s).
  const retrying = await confirmationRow(t);
  expect(retrying).toMatchObject({ status: "retrying" });
  expect(waitOf(retrying)).toBeGreaterThanOrEqual(20_000);
  expect(waitOf(retrying)).toBeLessThanOrEqual(ceiling(1));
  limited = false;
  await runAll(t);
  expect(await confirmationRow(t)).toMatchObject({ attempts: 2, status: "silent" });
});

test("our setup (403): final, as the Convex Resend component treats it: not retried, an error line and a to-do", async () => {
  await using env = setup((to) =>
    to === "anna@example.com" ? domainNotVerified() : accepted("re_sofie"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);

  const booked = await book(t, startArgs(courseId));
  await runAll(t);

  expect(env.log.filter((send) => send.to === "anna@example.com")).toHaveLength(1);
  const reason =
    "Resend rejected the message (403): validation_error: The strongbysofie.se domain is not verified.";
  expect(await confirmationRow(t)).toMatchObject({
    attempts: 1,
    problem: reason,
    status: "rejected",
  });
  // An error-level log line at once, which Sentry Logs alerts on.
  expect(reported(env.errors)).toEqual([
    `Booking ${booked.reference}: confirmation not sent, and not tried again: ${reason}`,
  ]);
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({
      kind: "confirmation",
      reference: booked.reference,
      status: "rejected",
    }),
  ]);
  // The booking stands, and the admins heard of it.
  expect((await rows(t)).bookings).toHaveLength(1);
  expect(everythingLogged(env)).not.toContain("anna@example.com");
});

test("our payload (another 400): the booking stands, not retried, Sentry and a to-do", async () => {
  await using env = setup((to) =>
    to === "anna@example.com"
      ? Response.json(
          { message: "Invalid `subject` field.", name: "validation_error" },
          { status: 422 },
        )
      : accepted("re_sofie"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);

  const booked = await book(t, startArgs(courseId));
  await runAll(t);

  expect(env.log.filter((send) => send.to === "anna@example.com")).toHaveLength(1);
  const reason = "Resend rejected the message (422): validation_error: Invalid `subject` field.";
  expect(await confirmationRow(t)).toMatchObject({
    attempts: 1,
    problem: reason,
    status: "rejected",
  });
  expect(reported(env.errors)).toEqual([
    `Booking ${booked.reference}: confirmation not sent, and not tried again: ${reason}`,
  ]);
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({
      attempts: 1,
      kind: "confirmation",
      problem: reason,
      reference: booked.reference,
      status: "rejected",
    }),
  ]);
  // The admins heard of the booking all the same.
  expect((await rows(t)).deliveries.map((row) => [row.kind, row.status])).toEqual([
    ["confirmation", "rejected"],
    ["notification", "silent"],
  ]);
});

test("an answer from Resend without an id can't be followed: rejected as ours, and reported", async () => {
  await using env = setup((to) =>
    to === "anna@example.com" ? Response.json({}) : accepted("re_sofie"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);

  const booked = await book(t, startArgs(courseId));
  await runAll(t);

  const reason = "Resend's answer had no id, so the email can't be followed";
  expect(await confirmationRow(t)).toMatchObject({ problem: reason, status: "rejected" });
  expect(reported(env.errors)).toEqual([
    `Booking ${booked.reference}: confirmation not sent, and not tried again: ${reason}`,
  ]);
});

test("retries run out after the twelfth try: given up, Sentry, and a to-do", async () => {
  await using env = setup((to) =>
    to === "anna@example.com" ? unavailable() : accepted("re_sofie"),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);

  const booked = await book(t, startArgs(courseId));
  await runAll(t);

  const toAnna = env.log.filter((send) => send.to === "anna@example.com");
  expect(toAnna).toHaveLength(EMAIL_MAX_ATTEMPTS);
  // Exponential, jittered: each wait below its ceiling (1, 2, 4, … 256 min, then 6 h).
  const waits = retryWaits(env.warnings);
  expect(waits).toHaveLength(EMAIL_MAX_ATTEMPTS - 1);
  expect(waits.every((wait, index) => wait >= 0 && wait <= ceiling(index + 1))).toBe(true);
  const reason = "Resend rejected the message (503): internal_server_error: Service unavailable";
  expect(await confirmationRow(t)).toMatchObject({
    attempts: EMAIL_MAX_ATTEMPTS,
    handledAt: null,
    lastProblem: reason,
    status: "gave_up",
  });
  expect(reported(env.errors)).toEqual([
    `Booking ${booked.reference}: confirmation never sent, gave up after ${EMAIL_MAX_ATTEMPTS} attempts: ${reason}`,
  ]);
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({
      attempts: EMAIL_MAX_ATTEMPTS,
      kind: "confirmation",
      problem: `Gave up after ${EMAIL_MAX_ATTEMPTS} attempts: ${reason}`,
      status: "gave_up",
    }),
  ]);
  // The booking stands, paid, and the admins heard of it 15 minutes after it was paid: Sofie
  // gets in touch another way (or tries it again once Resend is back).
  expect(
    (await rows(t)).bookings.map((booking) => [booking.state.kind, booking.adminNoticeState.kind]),
  ).toEqual([["paid", "sent"]]);
});

test("an attempt for an email no longer being tried sends nothing and changes nothing", async () => {
  await using env = setup(() => accepted("re_anna"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  await runAll(t);
  const confirmation = await confirmationRow(t);
  env.sends.mockClear();

  await t.action(internal.bookingEmail.attempt, { deliveryId: confirmation._id });
  await t.mutation(internal.emailDeliveries.recordAttempt, {
    deliveryId: confirmation._id,
    outcome: { failure: "transient", reason: "late", result: "failed", retryAfterMs: null },
  });

  expect(env.sends).not.toHaveBeenCalled();
  expect(await confirmationRow(t)).toEqual(confirmation);
});

test("a confirmation whose attempt never answers is tried again, and its booking is never removed", async () => {
  await using env = setup(() => accepted("re_anna"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, 1);
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await payBooking(t, booked.reference);
  // The scheduled attempt died without a word.
  await t.run(async (ctx) => {
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      if (job.state.kind === "pending" && job.name.startsWith("bookingEmail")) {
        await ctx.scheduler.cancel(job._id);
      }
    }
  });

  await advanceTime(t, STALLED_AFTER_MS + 1000);
  await runDueNow(t);

  expect(await confirmationRow(t)).toMatchObject({ attempts: 1, status: "accepted" });
  expect(await confirmationOnPage(t, booked.accessToken)).toBe("accepted");
});

test("a notification Resend won't address is listed for admins until one marks it handled", async () => {
  await using env = setup((to) => (to === "sofie@example.com" ? invalidTo() : accepted("re_anna")));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const booked = await book(t, startArgs(courseId));
  await runAll(t);
  const later = await book(t, startArgs(courseId, "bea@example.com"));
  await runAll(t);

  // An address, not an incident: a warning, nothing for Sentry.
  expect(reported(env.errors)).toEqual([]);
  expect(env.warnings).toHaveBeenCalledWith(
    "booking.email_undeliverable",
    expect.objectContaining({ email: "notification", reference: booked.reference }),
  );
  const problems = await admin.query(api.bookings.emailProblems, {});
  // Newest first.
  expect(problems?.map((listed) => listed.reference)).toEqual([later.reference, booked.reference]);
  expect(problems?.[1]).toEqual(
    expect.objectContaining({
      kind: "notification",
      participantName: "Anna Andersson",
      reference: booked.reference,
      status: "rejected",
      to: "sofie@example.com",
    }),
  );

  const problem = problems?.[1];
  if (!problem) {
    throw new Error("expected the refused notification");
  }
  expect(await visitor.query(api.bookings.emailProblems, {})).toBeNull();
  await expect(
    visitor.mutation(api.bookings.dismissEmailProblem, { id: problem.id }),
  ).rejects.toThrow("Not authorized");

  // Handled: it leaves the overview, but the card keeps it.
  await admin.mutation(api.bookings.dismissEmailProblem, { id: problem.id });
  expect(
    (await admin.query(api.bookings.emailProblems, {}))?.map((listed) => listed.reference),
  ).toEqual([later.reference]);
  const [, card] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(card?.emails.map((email) => email.status)).toEqual(["silent", "rejected"]);
});

test("an invoiced booking's receipt goes through the same retries, once, however often it is marked paid", async () => {
  let down = false;
  await using env = setup(() => (down ? unavailable() : accepted("re_any")));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  const { bookingId } = await bookInvoiced(t, startArgs(courseId));

  down = true;
  const paid: FunctionArgs<typeof api.bookings.markPaid> = {
    bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  };
  expect(await admin.mutation(api.bookings.markPaid, paid)).toEqual({
    alreadyPaid: false,
    receiptNumber: "SBS-2027-0001",
  });
  expect(await admin.mutation(api.bookings.markPaid, paid)).toEqual({
    alreadyPaid: true,
    receiptNumber: "SBS-2027-0001",
  });
  await runDueNow(t);
  const receipt = () => rows(t).then((all) => all.deliveries.filter((d) => d.kind === "receipt"));
  expect(await receipt()).toMatchObject([{ attempts: 1, status: "retrying" }]);

  down = false;
  await runAll(t);
  expect(await receipt()).toMatchObject([{ attempts: 2, status: "silent" }]);
  // Only the receipt: its confirmation and the admins' notice went before Swish payments.
  expect((await rows(t)).deliveries.map((row) => row.kind)).toEqual(["receipt"]);
  const [receiptRow] = await receipt();
  const receiptKeys = env.log.filter(
    (send) => send.key === `${bookingId}:receipt:${receiptRow?._id}`,
  );
  expect(receiptKeys).toHaveLength(2);
});

test("a receipt whose booking link can't be made isn't sent: a bug of ours, reported", async () => {
  await using env = setup(() => accepted("re_any"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  const { booked, bookingId } = await bookInvoiced(t, startArgs(courseId));
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", bookingId, {
      accessTokenEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await runAll(t);

  expect(env.sends).not.toHaveBeenCalled();
  expect(reported(env.errors)).toEqual([
    `Booking ${booked.reference}: receipt not sent, and not tried again: A booking's access token is unreadable`,
  ]);
});

test("a webhook event about a booking that is gone is still recorded, without a reference", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  await runAll(t);
  const [row] = (await rows(t)).bookings;
  if (!row) {
    throw new Error("expected the booking");
  }
  // Never done by the app: no booking is ever removed.
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", row._id);
  });

  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([]);
  const arrived = Date.now();
  expect(
    await t.mutation(internal.emailDeliveries.recordEvent, {
      problem: null,
      resendId: "re_anna",
      status: "delivered",
      statusAt: 0,
    }),
  ).toEqual({ changed: true, kind: "confirmation", reference: null });
  const delivered = (await rows(t)).deliveries.find((delivery) => delivery.kind === "confirmation");
  // No time in the event: the time it arrived (Convex's clock, never the event's 0).
  expect(delivered?.at).toBeGreaterThanOrEqual(arrived);
});

test("an email whose booking is gone, unpaid, or whose receipt can't be printed, isn't sent: reported, not retried", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  /** Makes the seller's number on a paid booking's receipt unopenable (the key changed). */
  const sealWithLostKey = async (bookingId: Id<"bookings">) =>
    await t.run(async (ctx) => {
      const booking = await ctx.db.get("bookings", bookingId);
      if (booking?.state.kind === "paid") {
        const receipt = booking.state.receipt;
        await ctx.db.patch("bookings", bookingId, {
          state: {
            ...booking.state,
            receipt: {
              ...receipt,
              seller: { ...receipt.seller, organisationNumberEncrypted: "v1.AAAA.AAAA" },
            },
          },
        });
      }
    });

  // An invoiced booking's receipt email.
  const anna = await bookInvoiced(t, startArgs(courseId));
  await admin.mutation(api.bookings.markPaid, {
    bookingId: anna.bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await sealWithLostKey(anna.bookingId);
  await runAll(t);

  // A Swish-paid booking's confirmation, which carries its receipt.
  const cia = await bookedOf(
    t.mutation(api.bookings.start, startArgs(courseId, "cia@example.com")),
  );
  await sealWithLostKey(await payBooking(t, cia.reference));
  await runAll(t);

  // A receipt and a confirmation for a booking not paid, and a notification for a booking that is gone.
  const bea = await bookedOf(
    t.mutation(api.bookings.start, startArgs(courseId, "bea@example.com")),
  );
  const beaRow = (await rows(t)).bookings.find((booking) => booking.reference === bea.reference);
  if (!beaRow) {
    throw new Error("expected Bea's booking");
  }
  const stray = async (kind: "confirmation" | "notification" | "receipt") =>
    await t.run(
      async (ctx) =>
        await ctx.db.insert("bookingEmails", {
          bookingId: beaRow._id,
          kind,
          state: { at: Date.now(), attempts: 0, kind: "sending", staleAt: Date.now() + 60_000 },
          to: kind === "notification" ? "sofie@example.com" : "bea@example.com",
        }),
    );
  await t.action(internal.bookingEmail.attempt, { deliveryId: await stray("receipt") });
  await t.action(internal.bookingEmail.attempt, { deliveryId: await stray("confirmation") });
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", beaRow._id);
  });
  await t.action(internal.bookingEmail.attempt, { deliveryId: await stray("notification") });

  expect(reported(env.errors)).toEqual([
    `Booking ${anna.booked.reference}: receipt not sent, and not tried again: Receipt SBS-2027-0001 can't be printed: its seller is unreadable`,
    `Booking ${cia.reference}: confirmation not sent, and not tried again: Receipt SBS-2027-0002 can't be printed: its seller is unreadable`,
    `Booking ${bea.reference}: receipt not sent, and not tried again: The booking has no receipt to email`,
    `Booking ${bea.reference}: confirmation not sent, and not tried again: An unpaid booking has no confirmation to send`,
    "Booking (gone): notification not sent, and not tried again: The booking to email is gone",
  ]);
  // Nothing went to either participant; only the admins' notice of Cia's booking.
  expect(env.log.map((send) => send.to)).toEqual(["sofie@example.com"]);
});

test("the Resend component's copies of old emails are pruned daily; the booking's own record stays", async () => {
  await using env = setup((to) => accepted(to === "anna@example.com" ? "re_anna" : "re_sofie"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  const emailId = await resendComponentEmailId(t, "re_anna");
  expect(await t.query(components.resend.lib.get, { emailId })).not.toBeNull();

  // Never finished by a webhook (as on a preview): kept for 60 days.
  vi.advanceTimersByTime(59 * 24 * 60 * 60_000);
  await t.mutation(internal.resendComponent.pruneOldEmails, {});
  await t.finishInProgressScheduledFunctions();
  vi.advanceTimersByTime(1000);
  await t.finishInProgressScheduledFunctions();
  expect(await t.query(components.resend.lib.get, { emailId })).not.toBeNull();

  vi.advanceTimersByTime(2 * 24 * 60 * 60_000);
  await t.mutation(internal.resendComponent.pruneOldEmails, {});
  await t.finishInProgressScheduledFunctions();
  vi.advanceTimersByTime(1000);
  await t.finishInProgressScheduledFunctions();
  expect(await t.query(components.resend.lib.get, { emailId })).toBeNull();
  expect(await confirmationRow(t)).toMatchObject({ resendId: "re_anna", status: "silent" });
});

test("a retry sends exactly what the first attempt wrote, under the same key, though the course changed since", async () => {
  // The first attempt times out on our side although Resend may have taken it; the retry
  // must match it byte for byte, or Resend refuses the key (409 invalid_idempotent_request).
  let down = true;
  await using env = setup(() => (down ? unavailable() : accepted("re_anna")));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  expect(await confirmationRow(t)).toMatchObject({ attempts: 1, status: "retrying" });

  // Sofie renames the course in between.
  await t.run(async (ctx) => {
    const course = await ctx.db.query("courses").first();
    if (course) {
      await ctx.db.patch("courses", course._id, { title: { en: "Renamed", sv: "Nytt namn" } });
    }
  });
  down = false;
  await runAll(t);
  expect(await confirmationRow(t)).toMatchObject({ attempts: 2, status: "silent" });

  const bodies = env.sends.mock.calls
    .map(([, init]) => ({
      body: String(init?.body),
      key: new Headers(init?.headers).get("Idempotency-Key"),
    }))
    .filter((send) => send.key?.includes(":confirmation:"));
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[0]?.body).toContain("Tjejpasset");
  // What was written is kept sealed, never as plain text.
  const [kept] = await t.run(async (ctx) => await ctx.db.query("bookingEmailContents").collect());
  expect(kept?.sealed).toMatch(/^v1\./);
  expect(kept?.sealed).not.toContain("Tjejpasset");
});

test("kept content that no longer opens (the key changed) is written again; a second keep changes nothing", async () => {
  let down = true;
  await using env = setup(() => (down ? unavailable() : accepted("re_anna")));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  const confirmation = await confirmationRow(t);
  const kept = async () =>
    await t.run(async (ctx) => await ctx.db.query("bookingEmailContents").collect());
  // Two attempts racing: the first one kept stays.
  await t.mutation(internal.emailDeliveries.keepContent, {
    emailId: confirmation._id,
    sealed: "v1.other.racing",
  });
  expect(await kept()).toHaveLength(1);
  expect((await kept())[0]?.sealed).not.toBe("v1.other.racing");
  // Sealed with a key the deployment no longer has: unreadable, so the retry writes it afresh.
  await t.run(async (ctx) => {
    const [content] = await ctx.db.query("bookingEmailContents").collect();
    if (content) {
      await ctx.db.patch("bookingEmailContents", content._id, { sealed: "v1.AAAA.AAAA" });
    }
  });
  down = false;
  await runAll(t);
  expect(await confirmationRow(t)).toMatchObject({ attempts: 2, status: "silent" });
  expect(env.errors).toHaveBeenCalledWith("personal_data.unreadable", {
    what: `bookingEmailContents ${confirmation._id}`,
  });
});

test("an attempt for a cancelled booking's email sends nothing, and an admin's retry of an email that's gone changes nothing", async () => {
  await using env = setup(() => accepted("re_anna"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  const confirmation = await confirmationRow(t);
  // Written straight in (the machine stops a cancelled booking's emails itself): still `sending`.
  await t.run(async (ctx) => {
    const booking = await ctx.db.query("bookings").first();
    if (booking) {
      await ctx.db.patch("bookings", booking._id, { state: { at: Date.now(), kind: "cancelled" } });
    }
    await ctx.db.patch("bookingEmails", confirmation._id, {
      state: { at: Date.now(), attempts: 1, kind: "sending", staleAt: Date.now() + 60_000 },
    });
  });
  expect(
    await t.query(internal.emailDeliveries.pending, { deliveryId: confirmation._id }),
  ).toBeNull();

  const gone = await t.run(async (ctx) => {
    const bookingRow = await ctx.db.query("bookings").first();
    if (!bookingRow) {
      throw new Error("expected the booking");
    }
    const id = await ctx.db.insert("bookingEmails", {
      bookingId: bookingRow._id,
      kind: "receipt",
      state: { at: Date.now(), attempts: 1, handledAt: null, kind: "gave_up", lastProblem: "" },
      to: "anna@example.com",
    });
    await ctx.db.delete("bookingEmails", id);
    return id;
  });
  expect(await admin.mutation(api.bookings.retryEmail, { id: gone })).toBeNull();
});

test("a parked event without a time is replayed at the time it is recorded", async () => {
  await using env = setup(() => accepted("re_anna"));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t, null);
  await book(t, startArgs(courseId));
  const confirmation = await confirmationRow(t);
  expect(
    await t.mutation(internal.emailDeliveries.recordEvent, {
      problem: null,
      resendId: "re_late",
      status: "delivered",
      statusAt: 0,
    }),
  ).toBe("parked");
  await t.run(async (ctx) => {
    await ctx.db.patch("bookingEmails", confirmation._id, {
      state: { at: Date.now(), attempts: 1, kind: "sending", staleAt: Date.now() + 60_000 },
    });
  });
  const recordedAt = Date.now();
  await t.mutation(internal.emailDeliveries.recordAttempt, {
    deliveryId: confirmation._id,
    outcome: { resendId: "re_late", result: "accepted" },
  });
  const delivered = await confirmationRow(t);
  expect(delivered.status).toBe("delivered");
  expect(delivered.at).toBeGreaterThanOrEqual(recordedAt);
});

test("the machines' history is kept 13 months, then pruned a batch at a time", async () => {
  await using env = setup(() => accepted("re_anna"));
  const t = env.t;
  await keepAppIdsApart(t);
  // More steps than one batch prunes, all written now.
  await t.mutation(components.stateMachines.lib.record, {
    facts: Array.from({ length: 501 }, (_, index) => ({
      by: "server",
      event: "EMAIL_REQUESTED",
      from: "start",
      kind: "step" as const,
      machine: "bookingEmail",
      reasons: [],
      subject: `old-${index}`,
      to: "sending",
    })),
  });
  // A year on: nothing goes yet.
  vi.advanceTimersByTime(365 * 24 * 60 * 60_000);
  expect(await t.mutation(internal.machines.pruneOldHistory, {})).toBe(0);
  // Past 13 months: a batch, and the rest by the run it schedules.
  vi.advanceTimersByTime(40 * 24 * 60 * 60_000);
  expect(await t.mutation(internal.machines.pruneOldHistory, {})).toBe(500);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await t.mutation(internal.machines.pruneOldHistory, {})).toBe(0);
});
