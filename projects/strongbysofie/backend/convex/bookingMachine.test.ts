import { drawLinkedDiagram, drawStateDiagram } from "@convex-dev/state-machines";
import { advanceTime, listHistoryOf, runAsInternal } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import readme from "../README.md?raw";
import { DEMO_SELLER } from "../src/demoData";
import { api, components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { BookingConfirmation } from "../src/bookings";
import type { StoredReceipt } from "../src/receipts";
import { NOTIFY_ADMINS_WITHIN_MS, booking } from "./bookingMachine";
import type { BookingState } from "./bookingValidators";
import { machines } from "./machines";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { bookedOf, keepAppIdsApart, modules, registerComponents, signedInUser } from "./test.setup";

/**
 * The `booking` machine: what each event does in each state, how it hears
 * from its confirmation's machine, and that the admins hear of a booking
 * exactly once, whichever comes first of the confirmation settling and the
 * 15-minute timer. Resend is a stubbed `fetch`: nothing is sent.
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

async function openCourse(t: TestConvex): Promise<OpenCourse> {
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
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

function startArgs(courseId: string, email = "anna@example.com"): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: { babyAge: null, health: "", instagramHandle: null },
    locale: "sv",
    participant: {
      address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      email,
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

/** Books, and runs the confirmation's first attempt. */
async function book(t: TestConvex, args: StartArgs): Promise<Booked> {
  const booked = await bookedOf(t.mutation(api.bookings.start, args));
  await runDueNow(t);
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

test("delivered first: the page says booked, and the admins hear of it at once, saying so; the timer finds nothing to do", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "pending" });
  expect((await pageOf(t, anna.accessToken))?.status).toBe("reserved");

  await webhook(t, { status: "delivered", to: "anna@example.com" });
  await runDueNow(t);
  // The booking is still just reserved; "booked" is its confirmation's having arrived.
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
  expect((await pageOf(t, anna.accessToken))?.status).toBe("confirmed");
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
  expect(await bookingHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "reserved", "participant"],
  ]);
  expect(await noticeHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "pending", "participant"],
    ["step", "CONFIRMATION_SETTLED", "pending", "sent", "bookingEmail"],
  ]);
});

test("the timer first: the admins hear at 15 minutes that the confirmation is on its way; delivered later, no second email", async () => {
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
  expect((await pageOf(t, anna.accessToken))?.status).toBe("confirmed");
  expect(notifications(env.sent)).toHaveLength(1);
  expect(await noticeHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "pending", "participant"],
    ["step", "SETTLE_DEADLINE_PASSED", "pending", "sent", "timer"],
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
  // The booking stands, its place held, and the page offers to fix the address.
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canChangeEmail: true,
    confirmation: "undelivered",
    status: "reserved",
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
    "CONFIRMATION_SETTLED",
  ]);
});

test("an admin who marks it paid or cancels it first needs no notice", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  await admin.mutation(api.bookings.cancel, { bookingId: anna.id });
  await advanceTime(t, NOTIFY_ADMINS_WITHIN_MS + 60_000);
  expect(await noticeOf(t, anna.id)).toMatchObject({ kind: "skipped" });
  expect(notifications(env.sent)).toEqual([]);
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
    (row) => row.state.kind === "paid",
  );
  if (paid?.state.kind !== "paid") {
    throw new Error("The seed paid no booking");
  }
  return { receipt: paid.state.receipt, row: paid };
}

/** One of each state, as a row in it holds it. */
function bookingStateOf(
  kind: BookingState["kind"],
  receipt: Extract<BookingState, { kind: "paid" }>["receipt"],
): BookingState {
  const at = Date.now();
  switch (kind) {
    case "reserved":
      return { kind, since: at };
    case "paid":
      return { at, kind, receipt };
    case "cancelled":
      return { at, kind };
  }
}

/** What the participant's and the admins' events do in each state: the state after, or refused. */
const EXPECTED = {
  cancelled: {},
  paid: {},
  reserved: {
    ADMIN_CANCELLED: "cancelled",
    ADMIN_MARKED_PAID: "paid",
    PARTICIPANT_CHANGED_EMAIL: "reserved",
  },
} as const satisfies Record<BookingState["kind"], Partial<Record<string, BookingState["kind"]>>>;

test("every participant and admin event in every state: the state it leads to, or refused", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const admin = await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
  const { receipt, row } = await demoReceipt(t);
  const { _creationTime: _time, _id, ...fields } = row;
  const events = [
    { type: "PARTICIPANT_BOOKED" },
    { to: "anna.new@example.com", type: "PARTICIPANT_CHANGED_EMAIL" },
    { receipt, type: "ADMIN_MARKED_PAID" },
    { type: "ADMIN_CANCELLED" },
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

test("only an admin marks paid or cancels; the participant's events need no sign-in", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const result = await visitor.run(
    async (ctx) =>
      await runAsInternal(machines, ctx, async (inner) =>
        booking.trySend(inner, anna.id, { type: "ADMIN_CANCELLED" }),
      ),
  );
  expect(result).toMatchObject({ code: "NOT_ALLOWED", status: "rejected" });
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
});

test("another address: only for one that didn't arrive; a new confirmation goes there, and the one before is handled", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  const change = async (email: string) => {
    const changed = await t.mutation(api.bookings.changeConfirmationEmail, {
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

  // Being retried (Resend's trouble, not the address's): nothing to fix.
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canChangeEmail: false,
    confirmation: "retrying",
  });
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
  expect(await change("Anna.Typo@example.com")).toEqual({ outcome: "changed" });
  // That one bounces: its to-do is handled as the next goes out.
  await webhook(t, { status: "bounced", to: "anna.typo@example.com" });
  expect(await change("anna.fixed@example.com")).toEqual({ outcome: "changed" });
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
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
  expect(await bookingHistory(t, anna.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "reserved", "participant"],
    ["step", "PARTICIPANT_CHANGED_EMAIL", "reserved", "reserved", "participant"],
    ["step", "PARTICIPANT_CHANGED_EMAIL", "reserved", "reserved", "participant"],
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

  // Delivered: confirmed, and no other address may be given.
  await webhook(t, { status: "delivered", to: "anna.fixed@example.com" });
  await runDueNow(t);
  expect((await pageOf(t, anna.accessToken))?.status).toBe("confirmed");
  expect(await change("someone.else@example.com")).toEqual({
    outcome: "rejected",
    problem: "NOT_NEEDED",
  });

  // A bounce after it was delivered: the page offers another address again, and it is taken.
  vi.advanceTimersByTime(60_000);
  await webhook(t, { status: "bounced", to: "anna.fixed@example.com" });
  expect(await pageOf(t, anna.accessToken)).toMatchObject({
    canChangeEmail: true,
    confirmation: "undelivered",
    status: "reserved",
  });
  expect(await change("anna.third@example.com")).toEqual({ outcome: "changed" });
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
    await t.mutation(api.bookings.changeConfirmationEmail, {
      email: "anna.third@example.com",
      token: anna.accessToken,
    }),
  ).toEqual({ outcome: "changed" });
  const states = await t.run(async (ctx) =>
    Object.fromEntries(
      (await ctx.db.query("bookingEmails").collect()).map((email) => [email.to, email.state.kind]),
    ),
  );
  expect(states).toEqual({
    "anna.second@example.com": "bounced",
    "anna.third@example.com": "sending",
    "anna@example.com": "replaced",
  });
});

test("marking paid sends the receipt through its own email machine; cancelling frees the place", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, startArgs(courseId));
  const bea = await book(t, startArgs(courseId, "bea@example.com"));
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    booked: 2,
    sessions: [{ id: "tue", spotsLeft: 0 }],
  });

  await admin.mutation(api.bookings.markPaid, {
    bookingId: anna.id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await admin.mutation(api.bookings.cancel, { bookingId: bea.id });
  await runDueNow(t);
  expect(await stateOf(t, anna.id)).toMatchObject({
    kind: "paid",
    receipt: { number: "SBS-2027-0001" },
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
  expect((await admin.query(api.bookings.counts, {}))?.[0]).toMatchObject({
    booked: 0,
    paid: 1,
    sessions: [{ id: "tue", spotsLeft: 1 }],
  });
  expect(await bookingHistory(t, bea.id)).toEqual([
    ["step", "PARTICIPANT_BOOKED", "start", "reserved", "participant"],
    ["step", "ADMIN_CANCELLED", "reserved", "cancelled", "admin"],
  ]);
});

test("code outside the machine can't write a booking's state", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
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

test("markPaid's receipt is only issued for a booking, course and seller it has checked", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  const issue = async (bookingId: Id<"bookings">) =>
    await t
      .mutation(internal.bookings.issueBookingReceipt, {
        bookingId,
        issuedAt: Date.now(),
        payment: { method: "swish", paidOn: "2027-01-12" },
      })
      .then(
        () => "issued",
        (error: Error) => error.message,
      );
  const checked = "markPaid checks the booking, its course and the seller first";
  // No seller saved yet.
  expect(await issue(anna.id)).toContain(checked);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  expect(await issue(anna.id)).toBe("issued");
  // A booking that isn't there, and one whose course isn't.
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
  expect(await issue(other)).toContain(checked);
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", other);
  });
  expect(await issue(other)).toContain(checked);
});

test("the receipt's facts are only there for a paid booking, and a page with no confirmation row says nothing of its email", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  // Not paid: nothing to print.
  expect(await t.query(internal.bookings.receiptEmailContext, { bookingId: anna.id })).toBeNull();
  // A booking from before confirmations were rows has none: unknown, never "delivered".
  await t.run(async (ctx) => {
    for (const email of await ctx.db.query("bookingEmails").collect()) {
      await ctx.db.delete("bookingEmails", email._id);
    }
  });
  expect((await t.query(api.bookings.byToken, { token: anna.accessToken }))?.confirmation).toBe(
    "unknown",
  );
  // Gone (never done by the app): nothing either.
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", anna.id);
  });
  expect(await t.query(internal.bookings.receiptEmailContext, { bookingId: anna.id })).toBeNull();
  expect(await t.query(internal.bookings.bookingEmailContext, { bookingId: anna.id })).toBeNull();
});

test("the deploy step takes the old status and receipt off bookings from before the machine, once", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, startArgs(courseId));
  const bea = await book(t, startArgs(courseId, "bea@example.com"));
  await admin.mutation(api.bookings.markPaid, {
    bookingId: bea.id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  const paid = await stateOf(t, bea.id);
  if (paid?.kind !== "paid") {
    throw new Error("expected Bea's booking paid");
  }
  // A receipt the state doesn't keep: refused, and nothing dropped.
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", anna.id, { receipt: paid.receipt, status: "paid" });
    await ctx.db.patch("bookings", bea.id, { receipt: paid.receipt, status: "paid" });
  });
  await expect(t.mutation(internal.bookings.dropLegacyFields, {})).rejects.toThrow(
    `Booking ${anna.reference}: its receipt ${paid.receipt.number} isn't in its state (reserved); nothing dropped`,
  );
  expect((await t.run(async (ctx) => await ctx.db.get("bookings", bea.id)))?.status).toBe("paid");
  // The same receipt as the state's, and none at all: dropped.
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", anna.id, { receipt: null, status: "booked" });
  });
  expect(await t.mutation(internal.bookings.dropLegacyFields, {})).toEqual({ changed: 2 });
  const rows = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
  expect(rows.every((row) => row.status === undefined && row.receipt === undefined)).toBe(true);
  expect(await t.mutation(internal.bookings.dropLegacyFields, {})).toEqual({ changed: 0 });
});

test("a confirmation that isn't the booking's latest tells it nothing when it settles", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  await t.mutation(api.bookings.changeConfirmationEmail, {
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
  await t.mutation(internal.emailDeliveries.recordEvent, {
    problem: null,
    resendId: "re_old",
    status: "delivered",
    statusAt: Date.now(),
  });
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
});

test("jobs the code before the machines scheduled still do their work, once, and never delete a booking", async () => {
  await using env = setup(acceptsAll);
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, startArgs(courseId));
  const emails = async (kind: "notification" | "receipt") =>
    (await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect())).filter(
      (email) => email.kind === kind,
    );
  using warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
  using errors = vi.spyOn(console, "error").mockImplementation(() => {});

  // The old safety net: the booking stays.
  await t.mutation(internal.bookings.dropUnconfirmed, { bookingId: anna.id });
  expect(await stateOf(t, anna.id)).toMatchObject({ kind: "reserved" });
  // The old report: an error line, not a throw.
  await t.mutation(internal.bookings.reportUnsentConfirmation, {
    reason: "Resend rejected the message (503)",
    reference: anna.reference,
  });
  expect(errors).toHaveBeenCalledWith(
    "booking.email_not_sent",
    expect.objectContaining({ reference: anna.reference }),
  );

  // The old notification job: queued once.
  await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: anna.id });
  await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: anna.id });
  expect((await emails("notification")).map((email) => email.to)).toEqual(["sofie@example.com"]);
  // The old receipt job: nothing before it is paid, then once.
  await t.action(internal.bookingEmail.sendReceiptEmail, { bookingId: anna.id });
  expect(await emails("receipt")).toEqual([]);
  await admin.mutation(api.bookings.markPaid, {
    bookingId: anna.id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await t.action(internal.bookingEmail.sendReceiptEmail, { bookingId: anna.id });
  expect(await emails("receipt")).toHaveLength(1);
  expect(warnings).toHaveBeenCalledWith("booking.legacy_email_skipped", {
    email: "receipt",
    reference: anna.reference,
  });
  // For a booking that's gone (never done by the app): nothing, and said so.
  const gone = await t.run(async (ctx) => {
    const row = await ctx.db.get("bookings", anna.id);
    if (!row) {
      throw new Error("expected Anna's booking");
    }
    const { _creationTime: _created, _id: _ownId, ...fields } = row;
    const id = await ctx.db.insert("bookings", fields);
    await ctx.db.delete("bookings", id);
    return id;
  });
  await t.mutation(internal.bookings.dropUnconfirmed, { bookingId: gone });
  await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: gone });
  expect(warnings).toHaveBeenCalledWith("booking.drop_unconfirmed_skipped", {
    reference: "(gone)",
  });
  expect(warnings).toHaveBeenCalledWith("booking.legacy_email_skipped", {
    email: "notification",
    reference: "(gone)",
  });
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
    canChangeEmail: false,
    confirmation: "held",
    status: "reserved",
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
  expect((await pageOf(t, anna.accessToken))?.confirmation).toBe("accepted");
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
    canChangeEmail: true,
    confirmation: "undelivered",
  });
  const [problem] = (await admin.query(api.bookings.emailProblems, {})) ?? [];
  expect(problem).toMatchObject({ retryable: false, status: "rejected" });
});

test("cancelling a booking stops its emails still being tried, and nothing more is sent for it", async () => {
  await using env = setup((to) => (to === "anna@example.com" ? unavailable() : acceptsAll(to)));
  const t = env.t;
  await keepAppIdsApart(t);
  const { admin, courseId } = await openCourse(t);
  const anna = await book(t, startArgs(courseId));
  await admin.mutation(api.bookings.cancel, { bookingId: anna.id });
  const sentBefore = env.sent.length;
  await advanceTime(t, 24 * 60 * 60_000);
  const [confirmation] = await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect());
  expect(confirmation?.state.kind).toBe("stopped");
  expect(env.sent).toHaveLength(sentBefore);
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
