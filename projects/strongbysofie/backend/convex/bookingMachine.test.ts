import { drawLinkedDiagram, drawStateDiagram } from "@convex-dev/state-machines";
import { advanceTime, listHistoryOf, runAsInternal } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import readme from "../README.md?raw";
import { api, components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { BookingConfirmation } from "../src/bookings";
import type { StoredReceipt } from "../src/receipts";
import { FAKE_PAID_AFTER_MS } from "../src/swish/client";
import { bookingEmail } from "./bookingEmailMachine";
import { NOTIFY_ADMINS_WITHIN_MS, PAYMENT_WINDOW_MS, booking } from "./bookingMachine";
import type { BookingState } from "./bookingValidators";
import { machines } from "./machines";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  TEST_PAYMENT_REFERENCE,
  bookedOf,
  keepAppIdsApart,
  modules,
  payBooking,
  registerComponents,
  rejectionOf,
  saveDemoSeller,
  signedInUser,
} from "./test.setup";

/**
 * The `booking` machine: paying with Swish to confirm (the fake Swish of
 * `SWISH_API_URL=fake`, or Swish's answers handed straight to
 * `swish.applyDecision`), what each event does in each state, how it hears
 * from its confirmation's machine, and that the admins hear of a paid
 * booking exactly once, whichever comes first of the confirmation settling
 * and the 15-minute timer. Resend is a stubbed `fetch`: nothing is sent.
 */

type StartArgs = FunctionArgs<typeof api.bookings.start>;

/** What Resend answers each send, by address. */
type Reply = (to: string) => Response;

/** A production backend on 12 January 2027 whose Resend answers `reply`, fake timers, logs quiet. */
function setup(reply: Reply) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("PERSONAL_DATA_KEY", btoa("p".repeat(32)));
  const sent: Array<{ text: string; to: string }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_url, init) => {
      const body: { text: string; to: Array<string> } = JSON.parse(String(init?.body));
      const to = body.to[0] ?? "";
      sent.push({ text: body.text, to });
      return reply(to);
    }),
  );
  const quiet = [
    vi.spyOn(console, "error").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
  ];
  const infos = vi.spyOn(console, "log").mockImplementation(() => {});
  const jitter = vi.spyOn(Math, "random").mockReturnValue(0.5);
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ infos, sent, t }, () => {
    for (const spy of [...quiet, infos, jitter]) {
      spy.mockRestore();
    }
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];

/** Resend takes every email, under an id of its address. */
const acceptsAll: Reply = (to) => Response.json({ id: `re_${to}` });

function unavailable() {
  return Response.json({ message: "Down", name: "internal_server_error" }, { status: 503 });
}

type OpenCourse = { admin: Awaited<ReturnType<typeof signedInUser>>; courseId: string };

/** An open course with two places a day, and Sofie's Swish number saved. */
async function openCourse(t: TestConvex): Promise<OpenCourse> {
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  await saveDemoSeller(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: {
      kind: "tjejtraning",
      prices: [{ amountSek: 1200, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      slug: null,
      spotsPerSession: 2,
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

function startArgs(courseId: string, email: string | null = "anna@example.com"): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      contact: email === null ? { kind: "none" } : { email, kind: "email" },
      firstName: "Anna",
      lastName: "Andersson",
      personalNumber: "18900101-9802",
    },
    sessionIds: ["tue"],
  };
}

/** Runs what is due now (zero-delay jobs and what they schedule at once), but no timer. */
async function runDueNow(t: TestConvex) {
  for (let round = 0; round < 3; round += 1) {
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
  }
}

/** A booking `start` made, with its row's id. */
type Booked = BookingConfirmation & { readonly id: Id<"bookings"> };

/** Books (`bookings.start`) without paying yet: its places held while it is paid. */
async function bookUnpaid(t: TestConvex, args: StartArgs): Promise<Booked> {
  const booked = await bookedOf(t.mutation(api.bookings.start, args));
  const row = await t.run(
    async (ctx) =>
      await ctx.db
        .query("bookings")
        .withIndex("by_reference", (q) => q.eq("reference", booked.reference))
        .unique(),
  );
  if (!row) {
    throw new Error("expected the booking");
  }
  return { ...booked, id: row._id };
}

/** Books, has Swish report it paid (`payBooking`), and runs its confirmation's first attempt. */
async function book(t: TestConvex, args: StartArgs): Promise<Booked> {
  const booked = await bookUnpaid(t, args);
  await payBooking(t, booked.reference);
  await runDueNow(t);
  return booked;
}

/**
 * Forgets what is scheduled for Swish (the request, the checks): a Swish
 * that never answers, so only the booking's own timer moves it.
 */
async function silenceSwish(t: TestConvex) {
  await t.run(async (ctx) => {
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      if (job.name.startsWith("swish") && job.state.kind === "pending") {
        await ctx.scheduler.cancel(job._id);
      }
    }
  });
}

/** The request a booking's state holds, as Swish's answers name it. */
async function requestOf(t: TestConvex, id: Id<"bookings">) {
  const state = await stateOf(t, id);
  if (!state || !("instructionId" in state)) {
    throw new Error(`expected a Swish request, the booking is ${state?.kind}`);
  }
  return { bookingId: id, instructionId: state.instructionId } satisfies Omit<
    FunctionArgs<typeof internal.swish.applyDecision>,
    "decision"
  >;
}

/** How many receipts the year's series has issued. */
async function receiptsIssued(t: TestConvex, year: number) {
  const counter = await t.run(
    async (ctx) =>
      await ctx.db
        .query("receiptCounters")
        .withIndex("by_year", (q) => q.eq("year", year))
        .unique(),
  );
  return (counter?.next ?? 1) - 1;
}

/**
 * A booking from before Swish payments: made through `start`, then written
 * back to the legacy `reserved` state, its admin notice `pending` and its
 * confirmation queued, as `start` left a booking then.
 */
async function bookLegacy(t: TestConvex, args: StartArgs): Promise<Booked> {
  const booked = await bookUnpaid(t, args);
  await silenceSwish(t);
  const contact = args.participant.contact;
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", booked.id, {
      adminNoticeState: { kind: "pending", notifyBy: Date.now() + NOTIFY_ADMINS_WITHIN_MS },
      state: { kind: "reserved", since: Date.now() },
    });
    if (contact.kind === "email") {
      await runAsInternal(machines, ctx, async (inner) => {
        await bookingEmail.create(
          inner,
          { bookingId: booked.id, kind: "confirmation", to: contact.email },
          { type: "EMAIL_REQUESTED" },
        );
      });
    }
  });
  await runDueNow(t);
  return booked;
}

async function stateOf(t: TestConvex, id: Id<"bookings">) {
  return (await t.run(async (ctx) => await ctx.db.get("bookings", id)))?.state;
}

/** What the admins were sent: each notification's text. */
function notifications(sent: ReadonlyArray<{ text: string; to: string }>) {
  return sent.filter((send) => send.to === "sofie@example.com").map((send) => send.text);
}

/** A webhook event about the email Resend took for `to` (`acceptsAll`'s id). */
async function webhook(
  t: TestConvex,
  opts: { readonly status: "bounced" | "delivered"; readonly to: string },
) {
  return await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: opts.status === "bounced" ? "The recipient's mail server rejected it." : null,
    resendId: `re_${opts.to}`,
    status: opts.status,
    statusAt: Date.now(),
  });
}

async function bookingHistory(t: TestConvex, id: Id<"bookings">) {
  const history = await listHistoryOf(t, components.stateMachines, "booking", id);
  // A linked machine's sender is `<machine>:<id>`: the machine says enough here.
  return history.map((fact) => [fact.kind, fact.event, fact.from, fact.to, fact.by.split(":")[0]]);
}

async function noticeHistory(t: TestConvex, id: Id<"bookings">) {
  const history = await listHistoryOf(t, components.stateMachines, "adminNotice", id);
  return history.map((fact) => [fact.kind, fact.event, fact.from, fact.to, fact.by.split(":")[0]]);
}

async function noticeOf(t: TestConvex, id: Id<"bookings">) {
  return (await t.run(async (ctx) => await ctx.db.get("bookings", id)))?.adminNoticeState;
}

async function pageOf(t: TestConvex, token: string) {
  return await t.query(api.bookings.byToken, { token });
}

test("pay to confirm: the places are held while Swish is asked, and the fake Swish's PAID confirms it, with its receipt", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "requestingPayment" });
  expect(await noticeOf(t, anna.id)).toEqual({ kind: "awaitingPayment" });
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({ kind: "startingPayment" });
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    paid: 0,
    sessions: [{ id: "tue", spotsLeft: 1 }],
    unpaid: 1,
  });

  // The request goes (`swish.requestPayment`): the page opens the Swish app with its token.
  await runDueNow(t);
  const awaiting = await stateOf(t, anna.id);
  expect(awaiting).toMatchObject({
    kind: "awaitingPayment",
    payeeAlias: "1234679304",
    token: expect.stringMatching(/^fake-/),
  });
  expect((await pageOf(t, anna.accessToken))?.state).toMatchObject({
    kind: "awaitingPayment",
    token: expect.stringMatching(/^fake-/),
  });
  // Nothing is confirmed, and nobody is emailed, until Swish says it is paid.
  expect(env.sent).toEqual([]);

  // The fake pays three seconds on; the check after five reads it back.
  await advanceTime(t, FAKE_PAID_AFTER_MS + 5000);
  await runDueNow(t);
  expect(await stateOf(t, anna.id)).toMatchObject({
    kind: "paid",
    receipt: {
      number: "SBS-2027-0001",
      payment: { method: "swish", paidOn: "2027-01-12", paymentReference: expect.any(String) },
    },
  });
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({
    kind: "paid",
    paidOn: "2027-01-12",
    receiptNumber: "SBS-2027-0001",
  });
  // Its confirmation, with the receipt, went to its email.
  expect(env.sent.filter((send) => send.to === "anna@example.com")).toEqual([
    { text: expect.stringContaining("SBS-2027-0001"), to: "anna@example.com" },
  ]);
  expect(await bookingHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "requestingPayment", "participant"],
    ["step", "SWISH_REQUEST_CREATED", "requestingPayment", "awaitingPayment", "server"],
    ["step", "SWISH_REPORTED_PAID", "awaitingPayment", "paid", "server"],
  ]);
  expect((await noticeHistory(t, anna.id)).slice(0, 2)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "awaitingPayment", "participant"],
    ["step", "PAYMENT_CONFIRMED", "awaitingPayment", "pending", "booking"],
  ]);
  // The later checks find it paid, and change nothing.
  await advanceTime(t, PAYMENT_WINDOW_MS);
  expect(await receiptsIssued(t, 2027)).toBe(1);
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({ paid: 1, unpaid: 0 });
});

test("nobody pays in time: the window passes, the places are free again, and the page offers to try again", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  const bea = await bookUnpaid(t, startArgs(courseId, "bea@example.com"));
  await silenceSwish(t);
  // Both places held while they are paid: a third is refused.
  expect(
    (await rejectionOf(t.mutation(api.bookings.start, startArgs(courseId, "cleo@example.com"))))
      .problems,
  ).toEqual(["SESSION_FULL"]);

  await advanceTime(t, PAYMENT_WINDOW_MS - 1000);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "requestingPayment" });
  await advanceTime(t, 2000);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "expired" });
  expect(await stateOf(t, bea.id)).toMatchObject({ kind: "expired" });
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    sessions: [{ id: "tue", spotsLeft: 2 }],
    unpaid: 0,
  });
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({
    kind: "expired",
    retry: { kind: "available" },
  });
  expect(await noticeOf(t, anna.id)).toEqual({ kind: "awaitingPayment" });
  expect(env.sent).toEqual([]);
  expect(await bookingHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "requestingPayment", "participant"],
    ["step", "PAYMENT_WINDOW_PASSED", "requestingPayment", "expired", "timer"],
  ]);

  // Someone else takes both places meanwhile: Anna can't try again until one is free.
  const cleo = await bookedOf(
    t.mutation(api.bookings.start, startArgs(courseId, "cleo@example.com")),
  );
  await bookedOf(t.mutation(api.bookings.start, startArgs(courseId, "dora@example.com")));
  expect(cleo.status).toBe("paying");
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({
    kind: "expired",
    retry: { kind: "unavailable", problem: "SESSION_FULL" },
  });
  expect(await t.mutation(api.bookings.retryPayment, { token: anna.accessToken })).toEqual({
    outcome: "rejected",
    problem: "SESSION_FULL",
  });
});

test("declined, then tried again: a new request holds the places again, and only its PAID counts", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  await runDueNow(t);
  await silenceSwish(t);
  const first = await requestOf(t, anna.id);
  await t.mutation(internal.swish.applyDecision, { ...first, decision: { kind: "declined" } });
  expect(await stateOf(t, anna.id)).toMatchObject({
    failure: { kind: "declined" },
    kind: "paymentFailed",
  });
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({
    kind: "paymentFailed",
    reason: "declined",
    retry: { kind: "available" },
  });
  // Only an unpaid booking is tried again; never one still paying.
  expect(await t.mutation(api.bookings.retryPayment, { token: "x".repeat(22) })).toEqual({
    outcome: "rejected",
    problem: "NOT_FOUND",
  });

  expect(await t.mutation(api.bookings.retryPayment, { token: anna.accessToken })).toEqual({
    outcome: "retrying",
  });
  expect(await t.mutation(api.bookings.retryPayment, { token: anna.accessToken })).toEqual({
    outcome: "rejected",
    problem: "NOT_NEEDED",
  });
  const second = await requestOf(t, anna.id);
  expect(second.instructionId).not.toBe(first.instructionId);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "requestingPayment" });

  // A late answer about the first request moves nothing; the second's PAID confirms it.
  await t.mutation(internal.swish.applyDecision, {
    ...first,
    decision: { datePaid: null, kind: "paid", paymentReference: "OLD" },
  });
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "requestingPayment" });
  await payBooking(t, anna.reference);
  expect(await stateOf(t, anna.id)).toMatchObject({
    kind: "paid",
    receipt: { payment: { paymentReference: TEST_PAYMENT_REFERENCE } },
  });
  expect((await bookingHistory(t, anna.id)).map((fact) => fact[1])).toEqual([
    "PARTICIPANT_BOOKED",
    "SWISH_REQUEST_CREATED",
    "SWISH_REPORTED_DECLINED",
    "PARTICIPANT_RETRIED",
    "SWISH_REQUEST_CREATED",
    "SWISH_REPORTED_PAID",
  ]);
});

test("an answer that doesn't match what was sent is an error, never a payment: no receipt is issued", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  await runDueNow(t);
  await silenceSwish(t);
  await t.mutation(internal.swish.applyDecision, {
    ...(await requestOf(t, anna.id)),
    decision: { code: "MISMATCH_AMOUNT", kind: "error" },
  });
  expect(await stateOf(t, anna.id)).toMatchObject({
    failure: { code: "MISMATCH_AMOUNT", kind: "error" },
    kind: "paymentFailed",
  });
  expect(await receiptsIssued(t, 2027)).toBe(0);
  expect((await pageOf(t, anna.accessToken))?.state).toMatchObject({
    kind: "paymentFailed",
    reason: "error",
  });
});

test("a refused request frees the places at once; Swish's own timeout reads as expired", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  await silenceSwish(t);
  await t.mutation(internal.swish.recordRequestRefused, {
    ...(await requestOf(t, anna.id)),
    code: "ACMT03",
  });
  expect(await stateOf(t, anna.id)).toMatchObject({
    failure: { code: "ACMT03", kind: "error" },
    kind: "paymentFailed",
  });

  const bea = await bookUnpaid(t, startArgs(courseId, "bea@example.com"));
  await runDueNow(t);
  await silenceSwish(t);
  await t.mutation(internal.swish.applyDecision, {
    ...(await requestOf(t, bea.id)),
    decision: { kind: "expired" },
  });
  expect(await stateOf(t, bea.id)).toMatchObject({ kind: "expired" });
});

test("a repeated PAID issues one receipt; a PAID after the window passed still confirms it", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  await runDueNow(t);
  await silenceSwish(t);
  const request = await requestOf(t, anna.id);
  // The window passes before Swish's answer arrives: the money moved all the same.
  await advanceTime(t, PAYMENT_WINDOW_MS + 1000);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "expired" });
  const paid = {
    ...request,
    decision: {
      datePaid: "2027-01-12T09:33:00.000Z",
      kind: "paid",
      paymentReference: TEST_PAYMENT_REFERENCE,
    },
  } as const satisfies FunctionArgs<typeof internal.swish.applyDecision>;
  await t.mutation(internal.swish.applyDecision, paid);
  await t.mutation(internal.swish.applyDecision, paid);
  await t.mutation(internal.swish.applyDecision, paid);
  const state = await stateOf(t, anna.id);
  expect(state).toMatchObject({ kind: "paid", receipt: { number: "SBS-2027-0001" } });
  expect(await receiptsIssued(t, 2027)).toBe(1);
  // Its confirmation went once.
  await runDueNow(t);
  expect(
    (await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect())).filter(
      (email) => email.kind === "confirmation",
    ),
  ).toHaveLength(1);
});

test("without an email: paid on its page only, the admins hear of it at once, and an email given later gets the confirmation", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId, null));
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "paid" });
  // Nothing to the participant; the admins' notice went at once, saying she gave no email.
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "sent" });
  expect(env.sent.map((send) => send.to)).toEqual(["sofie@example.com"]);
  expect(notifications(env.sent)).toEqual([expect.stringContaining("bokade utan e-post")]);
  expect(await noticeHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "awaitingPayment", "participant"],
    ["step", "PAYMENT_CONFIRMED", "awaitingPayment", "sent", "booking"],
  ]);
  const page = await pageOf(t, anna.accessToken);
  expect(page).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { kind: "none" }, name: "Anna Andersson" },
    state: { kind: "paid", receiptNumber: "SBS-2027-0001" },
  });

  // She gives one on the page: the confirmation, with the receipt, goes there; the admins hear nothing more.
  expect(
    await t.mutation(api.bookings.giveEmail, {
      email: " Anna@Example.com ",
      token: anna.accessToken,
    }),
  ).toEqual({ outcome: "given" });
  await runDueNow(t);
  expect(env.sent.map((send) => send.to)).toEqual(["sofie@example.com", "anna@example.com"]);
  expect(env.sent[1]?.text).toContain("SBS-2027-0001");
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canGiveEmail: false,
    participant: {
      contact: { confirmation: "accepted", email: "anna@example.com", kind: "email" },
    },
  });
  expect((await bookingHistory(t, anna.id)).at(-1)).toEqual([
    "step",
    "PARTICIPANT_GAVE_EMAIL",
    "paid",
    "paid",
    "participant",
  ]);
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "sent" });
});

test("an email given before paying is noted; the confirmation goes there once it is paid", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId, null));
  expect(
    await t.mutation(api.bookings.giveEmail, {
      email: "anna@example.com",
      token: anna.accessToken,
    }),
  ).toEqual({ outcome: "given" });
  await runDueNow(t);
  expect(env.sent).toEqual([]);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "awaitingPayment" });
  await payBooking(t, anna.reference);
  await runDueNow(t);
  expect(env.sent.map((send) => send.to)).toEqual(["anna@example.com"]);
  // With an email now, the admins wait for its confirmation to settle.
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "pending" });
});

test("delivered first: the page says booked, and the admins hear of it at once, saying so; the timer finds nothing to do", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "paid" });
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "pending" });
  expect((await pageOf(t, anna.accessToken))?.participant.contact).toMatchObject({
    confirmation: "accepted",
  });

  await webhook(t, { status: "delivered", to: "anna@example.com" });
  await runDueNow(t);
  expect((await pageOf(t, anna.accessToken))?.participant.contact).toMatchObject({
    confirmation: "delivered",
  });
  const sent = await noticeOf(t, anna.id);
  expect(sent).toMatchObject({ kind: "sent" });
  expect(notifications(env.sent)).toEqual([
    expect.stringContaining("Bekräftelsen är levererad till anna@example.com"),
  ]);
  expect(env.infos).toHaveBeenCalledWith(
    "booking.confirmation_settled",
    expect.objectContaining({ outcome: "delivered", reference: anna.reference }),
  );

  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS + 60_000);
  expect(notifications(env.sent)).toHaveLength(1);
  expect(await noticeOf(t, anna.id)).toEqual(sent);
  expect(await noticeHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "awaitingPayment", "participant"],
    ["step", "PAYMENT_CONFIRMED", "awaitingPayment", "pending", "booking"],
    ["step", "CONFIRMATION_SETTLED", "pending", "sent", "bookingEmail"],
  ]);
});

test("the timer first: the admins hear 15 minutes after payment that the confirmation is on its way; delivered later, no second email", async () => {
  let down = true;
  await using env = setup((to) =>
    down && to === "anna@example.com" ? unavailable() : acceptsAll(to),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));

  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS - 10_000);
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "pending" });
  expect(notifications(env.sent)).toEqual([]);
  await advanceTime(t, 20_000);
  await runDueNow(t);
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "sent" });
  expect(notifications(env.sent)).toEqual([
    expect.stringContaining("Bekräftelsen till anna@example.com skickas fortfarande."),
  ]);

  // Resend is back: the next retry goes, and is delivered.
  down = false;
  await advanceTime(t, 6 * 60 * 60_000);
  await webhook(t, { status: "delivered", to: "anna@example.com" });
  await runDueNow(t);
  expect((await pageOf(t, anna.accessToken))?.participant.contact).toMatchObject({
    confirmation: "delivered",
  });
  expect(notifications(env.sent)).toHaveLength(1);
  expect((await noticeHistory(t, anna.id)).map((fact) => fact[1])).toEqual([
    "PARTICIPANT_BOOKED",
    "PAYMENT_CONFIRMED",
    "SETTLE_DEADLINE_PASSED",
  ]);
});

test("a bounce first: the admins hear at once that it didn't arrive; the timer finds nothing to do", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));

  await webhook(t, { status: "bounced", to: "anna@example.com" });
  await runDueNow(t);
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "sent" });
  expect(notifications(env.sent)).toEqual([
    expect.stringContaining("Bekräftelsen kom inte fram till anna@example.com"),
  ]);
  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS + 60_000);
  expect(notifications(env.sent)).toHaveLength(1);
  // The booking stays paid, and the page offers to fix the address.
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { confirmation: "undelivered" } },
    state: { kind: "paid" },
  });
});

test("settled while the timer is already overdue: leaving pending takes its deadline, so the admins hear once", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));

  // The clock passes the deadline, and the delivery arrives before the timers' loop gets to it.
  vi.setSystemTime(Date.now() + NOTIFY_ADMINS_WITHIN_MS + 5000);
  await webhook(t, { status: "delivered", to: "anna@example.com" });
  await advanceTime(t, 60_000);
  await runDueNow(t);
  expect(notifications(env.sent)).toEqual([
    expect.stringContaining("Bekräftelsen är levererad till anna@example.com"),
  ]);
  expect((await noticeHistory(t, anna.id)).map((fact) => fact[1])).toEqual([
    "PARTICIPANT_BOOKED",
    "PAYMENT_CONFIRMED",
    "CONFIRMATION_SETTLED",
  ]);
});

test("an admin who cancels it before it is paid needs no notice, and its places are free", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  await admin.mutation(api.bookings.cancel, { bookingId: anna.id });
  await advanceTime(t, PAYMENT_WINDOW_MS + NOTIFY_ADMINS_WITHIN_MS);
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "cancelled" });
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "skipped" });
  expect(env.sent).toEqual([]);
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    sessions: [{ id: "tue", spotsLeft: 2 }],
  });
  // A paid one can't be cancelled.
  const bea = await book(t, startArgs(courseId, "bea@example.com"));
  await expect(admin.mutation(api.bookings.cancel, { bookingId: bea.id })).rejects.toThrow(
    /BOOKING_PAID/,
  );
});

/** A paid booking's receipt, from a booking the demo seed paid. */
async function demoReceipt(
  t: TestConvex,
): Promise<{ receipt: StoredReceipt; row: Doc<"bookings"> }> {
  // The seeds never run on production.
  vi.stubEnv("VERCEL_ENV", "preview");
  await t.mutation(internal.seed.seedPlaceholderCourses, {});
  await t.mutation(internal.seed.seedDemoBookings, {});
  const paid = (await t.run(async (ctx) => await ctx.db.query("bookings").collect())).find(
    (row) => row.state.kind === "paid" && row.participant.contact.kind === "email",
  );
  if (paid?.state.kind !== "paid") {
    throw new Error("The seed paid no booking");
  }
  return { receipt: paid.state.receipt, row: paid };
}

/** The Swish request every state below holds, and the answers name. */
const REQUEST = "0123456789ABCDEF0123456789ABCDEF";

/** One of each state, as a row in it holds it. */
function bookingStateOf(
  kind: BookingState["kind"],
  receipt: Extract<BookingState, { kind: "paid" }>["receipt"],
): BookingState {
  const at = Date.now();
  const request = { instructionId: REQUEST, payeeAlias: "1234679304" } satisfies Pick<
    Extract<BookingState, { kind: "requestingPayment" }>,
    "instructionId" | "payeeAlias"
  >;
  switch (kind) {
    case "requestingPayment":
      return { ...request, expiresAt: at + PAYMENT_WINDOW_MS, kind, since: at };
    case "awaitingPayment":
      return {
        ...request,
        expiresAt: at + PAYMENT_WINDOW_MS,
        kind,
        requestedAt: at,
        since: at,
        token: "token",
      };
    case "paymentFailed":
      return { at, failure: { kind: "declined" }, instructionId: REQUEST, kind };
    case "expired":
      return { at, instructionId: REQUEST, kind };
    case "reserved":
      return { kind, since: at };
    case "paid":
      return { at, kind, receipt };
    case "cancelled":
      return { at, kind };
  }
}

/** What each event (but the timer's) does in each state: the state after, or refused. */
const EXPECTED = {
  awaitingPayment: {
    ADMIN_CANCELLED: "cancelled",
    PARTICIPANT_GAVE_EMAIL: "awaitingPayment",
    SWISH_REPORTED_DECLINED: "paymentFailed",
    SWISH_REPORTED_ERROR: "paymentFailed",
    SWISH_REPORTED_EXPIRED: "expired",
    SWISH_REPORTED_PAID: "paid",
  },
  cancelled: {},
  expired: {
    ADMIN_CANCELLED: "cancelled",
    PARTICIPANT_GAVE_EMAIL: "expired",
    PARTICIPANT_RETRIED: "requestingPayment",
    SWISH_REPORTED_PAID: "paid",
  },
  paid: { PARTICIPANT_GAVE_EMAIL: "paid" },
  paymentFailed: {
    ADMIN_CANCELLED: "cancelled",
    PARTICIPANT_GAVE_EMAIL: "paymentFailed",
    PARTICIPANT_RETRIED: "requestingPayment",
    SWISH_REPORTED_PAID: "paid",
  },
  requestingPayment: {
    ADMIN_CANCELLED: "cancelled",
    PARTICIPANT_GAVE_EMAIL: "requestingPayment",
    SWISH_REQUEST_CREATED: "awaitingPayment",
    SWISH_REQUEST_REFUSED: "paymentFailed",
  },
  reserved: {
    ADMIN_CANCELLED: "cancelled",
    ADMIN_MARKED_PAID: "paid",
    PARTICIPANT_GAVE_EMAIL: "reserved",
  },
} as const satisfies Record<BookingState["kind"], Partial<Record<string, BookingState["kind"]>>>;

test("every event in every state: the state it leads to, or refused", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const { receipt, row } = await demoReceipt(t);
  const { _creationTime: _time, _id, ...fields } = row;
  const swish = { instructionId: REQUEST, payeeAlias: "1234679304" } satisfies Pick<
    Extract<BookingState, { kind: "requestingPayment" }>,
    "instructionId" | "payeeAlias"
  >;
  const events = [
    { ...swish, type: "PARTICIPANT_BOOKED" },
    { to: "anna.new@example.com", type: "PARTICIPANT_GAVE_EMAIL" },
    { ...swish, type: "PARTICIPANT_RETRIED" },
    { receipt, type: "ADMIN_MARKED_PAID" },
    { type: "ADMIN_CANCELLED" },
    { instructionId: REQUEST, token: "token", type: "SWISH_REQUEST_CREATED" },
    { code: "ACMT03", instructionId: REQUEST, type: "SWISH_REQUEST_REFUSED" },
    { instructionId: REQUEST, receipt, type: "SWISH_REPORTED_PAID" },
    { instructionId: REQUEST, type: "SWISH_REPORTED_DECLINED" },
    { code: "BE18", instructionId: REQUEST, type: "SWISH_REPORTED_ERROR" },
    { instructionId: REQUEST, type: "SWISH_REPORTED_EXPIRED" },
  ] as const;
  const seen: Array<[string, string, string]> = [];
  const expected: Array<[string, string, string]> = [];
  // SAFETY: EXPECTED's keys are exactly the state kinds it is typed with.
  for (const kind of Object.keys(EXPECTED) as Array<keyof typeof EXPECTED>) {
    for (const event of events) {
      const id = await t.run(
        async (ctx) =>
          await ctx.db.insert("bookings", { ...fields, state: bookingStateOf(kind, receipt) }),
      );
      const result = await admin.run(
        async (ctx) =>
          await runAsInternal(machines, ctx, async (inner) =>
            // SAFETY: the start event is sent to a born row on purpose, to see it refused.
            booking.trySend(inner, id, event as never),
          ),
      );
      const after = await stateOf(t, id);
      seen.push([kind, event.type, result.status === "done" ? (after?.kind ?? "") : result.code]);
      const leadsTo: Partial<Record<string, string>> = EXPECTED[kind];
      expected.push([kind, event.type, leadsTo[event.type] ?? "NOT_ACCEPTED"]);
    }
  }
  expect(seen).toEqual(expected);
});

test("Swish's answers about another request are refused by the guard", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { receipt, row } = await demoReceipt(t);
  const { _creationTime: _time, _id, ...fields } = row;
  for (const kind of ["requestingPayment", "awaitingPayment", "expired"] as const) {
    const id = await t.run(
      async (ctx) =>
        await ctx.db.insert("bookings", { ...fields, state: bookingStateOf(kind, receipt) }),
    );
    const result = await t.run(
      async (ctx) =>
        await runAsInternal(machines, ctx, async (inner) =>
          booking.trySend(
            inner,
            id,
            kind === "requestingPayment"
              ? { instructionId: "OTHER", token: "token", type: "SWISH_REQUEST_CREATED" }
              : { instructionId: "OTHER", receipt, type: "SWISH_REPORTED_PAID" },
          ),
        ),
    );
    expect(result).toMatchObject({ code: "GUARD_BLOCKED", status: "rejected" });
  }
});

test("only an admin cancels or marks paid; the participant's events need no sign-in", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const result = await visitor.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) =>
        booking.trySend(inner, anna.id, { type: "ADMIN_CANCELLED" }),
      ),
  );
  expect(result).toMatchObject({ code: "NOT_ALLOWED", status: "rejected" });
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "requestingPayment" });
});

test("another address: only for one that didn't arrive; a new confirmation goes there, and the one before is handled", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  const change = async (email: string) => {
    const changed = await t.mutation(api.bookings.giveEmail, {
      email,
      token: anna.accessToken,
    });
    await runDueNow(t);
    return changed;
  };
  const confirmations = async () =>
    Object.fromEntries(
      (await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect()))
        .filter((email) => email.kind === "confirmation")
        .map((email) => [email.to, email]),
    );
  const contact = async () => (await pageOf(t, anna.accessToken))?.participant.contact;

  // Being retried (Resend's trouble, not the address's): nothing to fix.
  expect(await pageOf(t, anna.accessToken)).toMatchObject({ canGiveEmail: false });
  expect(await contact()).toMatchObject({ confirmation: "retrying" });
  expect(await change("Anna.Typo@example.com")).toEqual({
    outcome: "rejected",
    problem: "NOT_NEEDED",
  });
  // Refused for the address: another one may be given, and the refused one is handled.
  await t.run(async (ctx) => {
    const [first] = await ctx.db.query("bookingEmails").collect();
    if (first) {
      await ctx.db.patch("bookingEmails", first._id, {
        state: {
          at: Date.now(),
          attempts: 2,
          failure: "recipient",
          handledAt: null,
          kind: "rejected",
          problem: "Invalid `to` field.",
        },
      });
    }
  });
  expect(await change("Anna.Typo@example.com")).toEqual({ outcome: "given" });
  // That one bounces: its to-do is handled as the next goes out.
  await webhook(t, { status: "bounced", to: "anna.typo@example.com" });
  expect(await change("anna.fixed@example.com")).toEqual({ outcome: "given" });
  const after = await confirmations();
  expect(after["anna@example.com"]?.state).toMatchObject({
    handledAt: expect.any(Number),
    kind: "rejected",
  });
  expect(after["anna.typo@example.com"]?.state).toMatchObject({
    handledAt: expect.any(Number),
    kind: "bounced",
  });
  expect(after["anna.fixed@example.com"]?.state.kind).toBe("accepted");
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "paid" });
  expect((await bookingHistory(t, anna.id)).slice(-2)).toEqual([
    ["step", "PARTICIPANT_GAVE_EMAIL", "paid", "paid", "participant"],
    ["step", "PARTICIPANT_GAVE_EMAIL", "paid", "paid", "participant"],
  ]);
  const first = after["anna@example.com"];
  const fixed = after["anna.fixed@example.com"];
  if (!first || !fixed) {
    throw new Error("expected both confirmations");
  }
  const fixedHistory = await listHistoryOf(t, components.stateMachines, "bookingEmail", fixed._id);
  expect(fixedHistory[0]).toMatchObject({
    by: `booking:${anna.id}`,
    event: "CONFIRMATION_REQUESTED",
  });
  const firstHistory = await listHistoryOf(t, components.stateMachines, "bookingEmail", first._id);
  expect(firstHistory.at(-1)).toMatchObject({ event: "REPLACED", to: "rejected" });
  // No receipt is issued again: the new confirmation carries the one there is.
  expect(await receiptsIssued(t, 2027)).toBe(1);

  // Delivered: no other address may be given.
  await webhook(t, { status: "delivered", to: "anna.fixed@example.com" });
  await runDueNow(t);
  expect(await contact()).toMatchObject({ confirmation: "delivered" });
  expect(await change("someone.else@example.com")).toEqual({
    outcome: "rejected",
    problem: "NOT_NEEDED",
  });

  // A bounce after it was delivered: the page offers another address again, and it is taken.
  vi.advanceTimersByTime(60_000);
  await webhook(t, { status: "bounced", to: "anna.fixed@example.com" });
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { confirmation: "undelivered" } },
  });
  expect(await change("anna.third@example.com")).toEqual({ outcome: "given" });
});

test("another address replaces every earlier confirmation still being tried, not only the latest", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  // An older confirmation still retried, and a newer one that bounced (written straight in).
  await t.run(async (ctx) => {
    await ctx.db.insert("bookingEmails", {
      bookingId: anna.id,
      kind: "confirmation",
      state: {
        at: Date.now(),
        attempts: 1,
        handledAt: null,
        kind: "bounced",
        problem: "Mailbox full",
        resendId: "re_bounced",
      },
      to: "anna.second@example.com",
    });
  });
  expect(
    await t.mutation(api.bookings.giveEmail, {
      email: "anna.third@example.com",
      token: anna.accessToken,
    }),
  ).toEqual({ outcome: "given" });
  const states = await t.run(async (ctx) =>
    Object.fromEntries(
      (await ctx.db.query("bookingEmails").collect())
        .filter((email) => email.kind === "confirmation")
        .map((email) => [email.to, email.state.kind]),
    ),
  );
  expect(states).toEqual({
    "anna.second@example.com": "bounced",
    "anna.third@example.com": "sending",
    "anna@example.com": "replaced",
  });
});

test("legacy: an invoiced booking from before Swish is still marked paid by hand, its receipt emailed; cancelling one frees its place", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await bookLegacy(t, startArgs(courseId));
  const bea = await bookLegacy(t, startArgs(courseId, "bea@example.com"));
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    sessions: [{ id: "tue", spotsLeft: 0 }],
    unpaid: 2,
  });
  expect((await pageOf(t, anna.accessToken))?.state).toEqual({ kind: "invoiced" });

  await admin.mutation(api.bookings.markPaid, {
    bookingId: anna.id,
    method: "bankgiro",
    paidOn: "2027-01-12",
  });
  await admin.mutation(api.bookings.cancel, { bookingId: bea.id });
  await runDueNow(t);
  expect(await stateOf(t, anna.id)).toMatchObject({
    kind: "paid",
    receipt: {
      number: "SBS-2027-0001",
      payment: { method: "legacyManual", paidOn: "2027-01-12", via: "bankgiro" },
    },
  });
  expect((await pageOf(t, anna.accessToken))?.state).toMatchObject({
    kind: "paid",
    receiptNumber: "SBS-2027-0001",
  });
  const receipt = (await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect())).find(
    (email) => email.kind === "receipt",
  );
  expect(receipt).toMatchObject({ bookingId: anna.id, to: "anna@example.com" });
  if (!receipt) {
    throw new Error("expected the receipt");
  }
  const history = await listHistoryOf(t, components.stateMachines, "bookingEmail", receipt._id);
  expect(history[0]).toMatchObject({ by: `booking:${anna.id}`, event: "RECEIPT_REQUESTED" });
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "skipped" });
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    paid: 1,
    sessions: [{ id: "tue", spotsLeft: 1 }],
  });
  expect((await bookingHistory(t, bea.id)).at(-1)).toEqual([
    "step",
    "ADMIN_CANCELLED",
    "reserved",
    "cancelled",
    "admin",
  ]);
  // Only an invoiced booking is marked paid by hand: one paid with Swish has its receipt from Swish.
  const cleo = await bookUnpaid(t, startArgs(courseId, "cleo@example.com"));
  await expect(
    admin.mutation(api.bookings.markPaid, {
      bookingId: cleo.id,
      method: "swish",
      paidOn: "2027-01-12",
    }),
  ).rejects.toThrow(/BOOKING_NOT_INVOICED/);
});

test("legacy: cancelling an invoiced booking stops its emails still being tried, and nothing more is sent for it", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await bookLegacy(t, startArgs(courseId));
  await admin.mutation(api.bookings.cancel, { bookingId: anna.id });
  const sentBefore = env.sent.length;
  await advanceTime(t, 24 * 60 * 60_000);
  const [confirmation] = await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect());
  expect(confirmation?.state.kind).toBe("stopped");
  expect(env.sent).toHaveLength(sentBefore);
});

test("code outside the machine can't write a booking's state", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  // SAFETY: the types refuse a write to `state`; the point is that the db refuses it too.
  const write = { state: { at: Date.now(), kind: "cancelled" } } as never;
  const caught = await t.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) =>
        inner.db.patch("bookings", anna.id, write).then(
          () => null,
          (error: { data?: { code?: string } }) => error.data?.code,
        ),
      ),
  );
  expect(caught).toBe("STATE_WRITE_OUTSIDE_MACHINE");
});

test("the README's diagrams are the ones the machines' rules draw", () => {
  expect(
    readme.includes(drawStateDiagram(booking.manifest)),
    "README.md's booking diagram is out of date: paste drawStateDiagram's output",
  ).toBe(true);
  expect(
    readme.includes(drawLinkedDiagram(machines.manifests)),
    "README.md's diagram of the two machines is out of date: paste drawLinkedDiagram's output",
  ).toBe(true);
});

test("a receipt is only issued for a booking, course and seller there are", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  const issue = async (bookingId: Id<"bookings">) =>
    await t
      .mutation(internal.bookings.issueBookingReceipt, {
        bookingId,
        issuedAt: Date.now(),
        payment: { method: "swish", paidOn: "2027-01-12", paymentReference: "REF" },
      })
      .then(
        () => "issued",
        (error: Error) => error.message,
      );
  const missing = "A receipt needs the booking, its course and the seller";
  expect(await issue(anna.id)).toBe("issued");
  // A booking that isn't there, one whose course isn't, and no seller.
  const other = await t.run(async (ctx) => {
    const row = await ctx.db.get("bookings", anna.id);
    if (!row) {
      throw new Error("expected the booking");
    }
    const course = await ctx.db.get("courses", row.courseId);
    if (!course) {
      throw new Error("expected the course");
    }
    const { _creationTime: _time, _id, ...fields } = row;
    const { _creationTime: _courseTime, _id: _courseId, ...courseFields } = course;
    const copy = await ctx.db.insert("courses", courseFields);
    const courseless = await ctx.db.insert("bookings", { ...fields, courseId: copy });
    // Never done by the app: courses are only soft-deleted.
    await ctx.db.delete("courses", copy);
    return courseless;
  });
  expect(await issue(other)).toContain(missing);
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", other);
  });
  expect(await issue(other)).toContain(missing);
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query("settings").collect()) {
      await ctx.db.delete("settings", row._id);
    }
  });
  expect(await issue(anna.id)).toContain(missing);
});

test("the receipt's facts are only there for a paid booking, and an email with no confirmation sent reads as unknown", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await bookUnpaid(t, startArgs(courseId));
  // Not paid: nothing to print, and no confirmation yet.
  expect(await t.query(internal.bookings.receiptEmailContext, { bookingId: anna.id })).toBeNull();
  expect((await pageOf(t, anna.accessToken))?.participant.contact).toEqual({
    confirmation: "unknown",
    email: "anna@example.com",
    kind: "email",
  });
  expect(
    (await t.query(internal.bookings.bookingEmailContext, { bookingId: anna.id }))?.payment,
  ).toEqual({ kind: "unpaid" });
  // Gone (never done by the app): nothing either.
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", anna.id);
  });
  expect(await t.query(internal.bookings.receiptEmailContext, { bookingId: anna.id })).toBeNull();
  expect(await t.query(internal.bookings.bookingEmailContext, { bookingId: anna.id })).toBeNull();
});

test("a confirmation that isn't the booking's latest tells it nothing when it settles", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  // The first is being retried; it is replaced only once it didn't arrive for its address.
  await t.run(async (ctx) => {
    const [first] = await ctx.db.query("bookingEmails").collect();
    if (first) {
      await ctx.db.patch("bookingEmails", first._id, {
        state: {
          at: Date.now(),
          attempts: 1,
          failure: "recipient",
          handledAt: null,
          kind: "rejected",
          problem: "Invalid `to` field.",
        },
      });
    }
  });
  await t.mutation(api.bookings.giveEmail, {
    email: "anna.fixed@example.com",
    token: anna.accessToken,
  });
  await runDueNow(t);
  // The new one is the latest; a late answer about the old one (written in by hand) moves nothing.
  const old = (await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect())).find(
    (email) => email.to === "anna@example.com",
  );
  if (!old) {
    throw new Error("expected the old confirmation");
  }
  await t.run(async (ctx) => {
    await ctx.db.patch("bookingEmails", old._id, {
      state: {
        at: Date.now(),
        attempts: 1,
        kind: "accepted",
        quietAt: Date.now() + 60_000,
        resendId: "re_old",
      },
    });
  });
  const noticeBefore = await noticeOf(t, anna.id);
  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_old",
    status: "delivered",
    statusAt: Date.now(),
  });
  expect(await noticeOf(t, anna.id)).toEqual(noticeBefore);
});

test("refused for a reason of ours (403): the page says it comes as soon as it can, offers no other address, and an admin tries it again", async () => {
  let refused = true;
  await using env = setup((to) =>
    refused && to === "anna@example.com"
      ? Response.json(
          { message: "The domain is not verified.", name: "validation_error" },
          { status: 403 },
        )
      : acceptsAll(to),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canGiveEmail: false,
    participant: { contact: { confirmation: "held" } },
    state: { kind: "paid" },
  });
  const [problem] = (await admin.query(api.bookings.emailProblems, {})) ?? [];
  expect(problem).toMatchObject({ kind: "confirmation", retryable: true, status: "rejected" });
  if (!problem) {
    throw new Error("expected the to-do");
  }
  // The domain verified: an admin asks for it again, and it goes.
  refused = false;
  await admin.mutation(api.bookings.retryEmail, { id: problem.id });
  await runDueNow(t);
  expect((await pageOf(t, anna.accessToken))?.participant.contact).toMatchObject({
    confirmation: "accepted",
  });
});

test("a refused address can't be retried by an admin: the participant gives another", async () => {
  await using env = setup((to) =>
    to === "anna@example.com"
      ? Response.json({ message: "Invalid `to` field.", name: "validation_error" }, { status: 422 })
      : acceptsAll(to),
  );
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canGiveEmail: true,
    participant: { contact: { confirmation: "undelivered" } },
  });
  const [problem] = (await admin.query(api.bookings.emailProblems, {})) ?? [];
  expect(problem).toMatchObject({ retryable: false, status: "rejected" });
});

test("Resend's sent may carry an earlier time than ours for accepted: it still moves it along", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  await book(t, startArgs(courseId));
  const recorded = await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_anna@example.com",
    status: "sent",
    statusAt: Date.now() - 60_000,
  });
  expect(recorded).toMatchObject({ changed: true });
});
