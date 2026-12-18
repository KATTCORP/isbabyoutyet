import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { makeFunctionReference } from "convex/server";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import type { BookingRejection } from "../src/bookingRules";
import { DEMO_SELLER } from "../src/demoData";
import type { SellerPayment } from "../src/payment";
import { api, internal } from "./_generated/api";
import type { BookingAdminError } from "./bookings";
import schema from "./schema";
import { makeResource } from "./test.resource";
import { bookedOf, modules, registerComponents, rejectionOf, signedInUser } from "./test.setup";

// From Skatteverket's published test numbers; nobody's.
const PERSONAL_NUMBER = "189001019802";
const STREET = "Hemliga gatan 7";

/**
 * A backend on 12 January 2027 with fake timers (scheduled emails run only
 * when a test lets them) and `console.log` captured, which is where local
 * backends "send" email.
 */
function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  return makeResource({ log, t }, () => {
    log.mockRestore();
    vi.useRealTimers();
  });
}

type TestConvex = ReturnType<typeof setup>["t"];
type CourseArgs = FunctionArgs<typeof api.courses.create>["course"];
type StartArgs = FunctionArgs<typeof api.bookings.start>;

/** A mammaträning on Tuesdays and Thursdays: 960 kr for one day a week, 1 650 kr for both. */
function mamma(overrides: Partial<CourseArgs> = {}): CourseArgs {
  return {
    kind: "mammatraning",
    prices: [
      { amountSek: 1650, sessionsPerWeek: 2 },
      { amountSek: 960, sessionsPerWeek: 1 },
    ],
    sessions: [
      {
        endTime: "11:00",
        id: "tue",
        note: { en: "Mums only", sv: "Bara mammor" },
        startTime: "10:00",
        weekday: 2,
      },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
    slug: "mammatraning-var-2027",
    spotsPerSession: null,
    startDate: "2027-01-19",
    status: "open",
    summary: { en: "Six weeks.", sv: "Sex veckor." },
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
    weeks: 6,
    ...overrides,
  };
}

/** `bookings.counts` for `mamma()`'s days, which have no limit. */
const NO_LIMIT_DAYS = [
  { id: "tue", spotsLeft: null },
  { id: "thu", spotsLeft: null },
];

async function sofie(t: TestConvex) {
  return await signedInUser(t, { email: "sofie@example.com", isAdmin: true });
}

/** `name` is "First Last": the first word is the first name, the rest the last name. */
function participant(name: string): StartArgs["participant"] {
  const [firstName = "", ...rest] = name.split(" ");
  return {
    address: { city: "Malmö", postalCode: "21134", street: STREET },
    email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
    firstName,
    lastName: rest.join(" "),
    personalNumber: "18900101-9802",
  };
}

function startArgs(courseId: string, overrides: Partial<StartArgs> = {}): StartArgs {
  return {
    acceptedResponsibility: true,
    acceptedTerms: true,
    courseId,
    details: {
      babyAge: "4 månader",
      health: "Lite ont i axeln",
      instagramHandle: "anna.tranar",
    },
    locale: "sv",
    participant: participant("Anna Andersson"),
    sessionIds: ["tue", "thu"],
    ...overrides,
  };
}

/**
 * A time written by a transaction at `iso`. convex-test runs each transaction
 * at least 1 ms after the last, as the Convex backend does, so a write a tick
 * lands on comes a few ms after it.
 */
function pinnedAt(iso: string) {
  return expect.closeTo(Date.parse(iso), -3);
}

type Attempt = { courseId: string; name: string; sessionIds: Array<string> };

/** Tries to book `name` onto `sessionIds` of the course: what `start` answered. */
async function tryToBook(t: TestConvex, opts: Attempt) {
  return await t.action(
    api.bookings.start,
    startArgs(opts.courseId, { participant: participant(opts.name), sessionIds: opts.sessionIds }),
  );
}

/** Books `name` onto `sessionIds` of the course. */
async function book(t: TestConvex, opts: Attempt) {
  return await bookedOf(tryToBook(t, opts));
}

/** Lets `ms` pass, and whatever was scheduled for then run to its end. */
async function tick(t: TestConvex, ms: number) {
  vi.advanceTimersByTime(ms);
  await t.finishInProgressScheduledFunctions();
}

async function errorData(call: Promise<unknown>) {
  const rejected = await call.then(
    () => null,
    (error: Error) => error,
  );
  if (!(rejected instanceof ConvexError)) {
    throw new TypeError(`expected a ConvexError, got ${String(rejected)}`);
  }
  // SAFETY: bookings.ts throws only these shapes as ConvexError data.
  return rejected.data as BookingAdminError | BookingRejection;
}

async function bookingRows(t: TestConvex) {
  return await t.run(async (ctx) => await ctx.db.query("bookings").collect());
}

async function bookingRow(t: TestConvex, reference: string) {
  const rows = await bookingRows(t);
  const row = rows.find((candidate) => candidate.reference === reference);
  if (!row) {
    throw new Error("expected the booking");
  }
  return row;
}

async function receiptCounters(t: TestConvex) {
  const counters = await t.run(async (ctx) => await ctx.db.query("receiptCounters").collect());
  return counters.map((counter) => [counter.year, counter.next]);
}

function emailsSent(log: ReturnType<typeof setup>["log"]) {
  return log.mock.calls.flatMap(([message, details]) =>
    message === "email.skipped_local_delivery" ? [details] : [],
  );
}

/** Every email delivery recorded, oldest first, without its timestamps. */
async function deliveries(t: TestConvex) {
  const rows = await t.run(async (ctx) => await ctx.db.query("emailDeliveries").collect());
  return rows.map((row) => ({
    kind: row.kind,
    resendId: row.resendId,
    status: row.status,
    to: row.to,
  }));
}

async function spotsLeft(t: TestConvex) {
  const [course] = await t.query(api.courses.listPublic, {});
  return Object.fromEntries(
    (course?.sessions ?? []).map((session) => [session.id, session.spotsLeft]),
  );
}

test("a booking is priced from the course and answered once, without personnummer or address", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const confirmation = await bookedOf(
    t.action(
      api.bookings.start,
      startArgs(courseId, {
        participant: {
          ...participant("Anna Andersson"),
          email: " Anna@Example.com ",
          firstName: " Anna  Maria ",
          lastName: " Andersson ",
        },
      }),
    ),
  );

  expect(confirmation).toEqual({
    accessToken: expect.stringMatching(/^[A-Za-z0-9_-]{22}$/),
    amountSek: 1650,
    course: {
      id: courseId,
      kind: "mammatraning",
      slug: "mammatraning-var-2027",
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
      weeks: 6,
    },
    participant: { email: "anna@example.com", name: "Anna Maria Andersson" },
    reference: expect.stringMatching(/^[A-HJ-NP-Z2-9]{6}$/),
    sessions: mamma().sessions,
    sessionsPerWeek: 2,
    status: "booked",
  });
  // Stored in its parts, single-spaced, and in full for everything that shows a name.
  expect((await bookingRow(t, confirmation.reference)).participant).toMatchObject({
    firstName: "Anna Maria",
    lastName: "Andersson",
    name: "Anna Maria Andersson",
  });
  const answered = JSON.stringify(confirmation);
  expect(answered).not.toContain(PERSONAL_NUMBER);
  expect(answered).not.toContain("9802");
  expect(answered).not.toContain(STREET);
  expect(answered).not.toContain("211 34");

  // One day costs the course's price for one day, whatever the browser says.
  const oneDay = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });
  expect(oneDay).toMatchObject({ amountSek: 960, sessionsPerWeek: 1 });
  expect(oneDay.sessions.map((session) => session.id)).toEqual(["thu"]);
});

test("a booking needs both boxes ticked, and stores only what the form asks", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const unticked = [
    { ...startArgs(courseId), acceptedResponsibility: false },
    { ...startArgs(courseId), acceptedTerms: false },
  ];
  // Untyped, as a browser's request is: the point is one the validator refuses.
  const untypedStart = makeFunctionReference<"action">("bookings:start");
  for (const args of unticked) {
    await expect(t.action(untypedStart, args)).rejects.toThrow("Expected `true`, got `false`");
  }
  expect(await bookingRows(t)).toEqual([]);

  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  expect(row.details).toEqual({
    babyAge: "4 månader",
    health: "Lite ont i axeln",
    instagramHandle: "anna.tranar",
  });
  expect(Object.keys(row.participant).toSorted()).toEqual([
    "address",
    "email",
    "firstName",
    "lastName",
    "name",
    "personalNumberEncrypted",
  ]);
});

test("a booking made before the form changed still lists, its note shown as health", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  // The shape production's first rows have: phone, experience, the group chat box and a note,
  // and one full name without its parts.
  const { firstName: _first, lastName: _last, ...withoutParts } = row.participant;
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      details: {
        babyAge: "4 månader",
        experience: "some",
        instagramHandle: null,
        joinGroupChat: true,
        note: "Ont i ena handleden",
      },
      participant: { ...withoutParts, phone: "+46701740605" },
    });
  });

  const [listed] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(listed?.details).toEqual({
    babyAge: "4 månader",
    health: "Ont i ena handleden",
    instagramHandle: null,
  });
  expect(listed?.participant).not.toHaveProperty("phone");
  expect(listed?.participant).toMatchObject({
    firstName: null,
    lastName: null,
    name: "Anna Andersson",
  });
  const [summary] = (await admin.query(api.bookings.listAll, {})) ?? [];
  expect(summary?.participant).toEqual({
    email: "anna.andersson@example.com",
    firstName: null,
    lastName: null,
    name: "Anna Andersson",
  });
});

test("the personnummer is stored sealed, and only an admin gets it back", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const first = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await tick(t, 60_000);
  const second = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });

  const rows = await bookingRows(t);
  expect(JSON.stringify(rows)).not.toContain(PERSONAL_NUMBER);
  expect(JSON.stringify(rows)).not.toContain("9802");
  const sealed = rows.map((row) => row.participant.personalNumberEncrypted);
  expect(sealed).toEqual([expect.stringMatching(/^v1\./), expect.stringMatching(/^v1\./)]);
  // The same number, sealed twice, never looks the same.
  expect(sealed[0]).not.toBe(sealed[1]);

  const listed = await admin.query(api.bookings.listForCourse, { courseId });
  expect(listed?.map((booking) => booking.reference)).toEqual([second.reference, first.reference]);
  expect(listed?.[1]).toEqual({
    amountSek: 960,
    confirmationEmailedAt: expect.any(Number),
    createdAt: pinnedAt("2027-01-12T09:30:00.000Z"),
    details: startArgs(courseId).details,
    emails: [
      {
        kind: "confirmation",
        problem: null,
        status: "logged",
        statusAt: expect.any(Number),
        to: "anna.andersson@example.com",
      },
      {
        kind: "notification",
        problem: null,
        status: "logged",
        statusAt: expect.any(Number),
        to: "sofie@example.com",
      },
    ],
    id: rows[0]?._id,
    locale: "sv",
    paidOn: null,
    participant: {
      address: { city: "Malmö", postalCode: "211 34", street: STREET },
      email: "anna.andersson@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      name: "Anna Andersson",
      personalNumber: PERSONAL_NUMBER,
    },
    paymentMethod: null,
    receiptEmailedAt: null,
    receiptNumber: null,
    reference: first.reference,
    sessionIds: ["tue"],
    sessionsPerWeek: 1,
    status: "booked",
    updatedAt: pinnedAt("2027-01-12T09:30:00.000Z"),
  });
  expect(await admin.query(api.bookings.listForCourse, { courseId: "not-an-id" })).toEqual([]);
});

test("a booking's token opens its own page, live, with nothing sensitive in it", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });

  // 256 bits as base64url; only its hash and a sealed copy are stored.
  expect(anna.accessToken).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(anna.accessToken).not.toBe(bea.accessToken);
  const row = await bookingRow(t, anna.reference);
  expect(row.accessTokenHash).toMatch(/^[0-9a-f]{64}$/);
  expect(row.accessTokenEncrypted).toMatch(/^v1\./);
  expect(JSON.stringify(await bookingRows(t))).not.toContain(anna.accessToken);

  // No sign-in: the token is the key.
  const page = await t.query(api.bookings.byToken, { token: anna.accessToken });
  const { accessToken: _token, ...confirmed } = anna;
  // While it waits to be paid, it says how: the seller's bankgiro and Swish, ten days from booking.
  expect(page).toEqual({
    ...confirmed,
    paidOn: null,
    payment: {
      amountSek: 1650,
      bankgiro: "000-0000",
      dueDate: "2027-01-22",
      reference: anna.reference,
      swish: "070-174 06 99",
    },
    receiptNumber: null,
  });
  const everything = JSON.stringify(page);
  for (const hidden of [PERSONAL_NUMBER, "9802", STREET, "211 34", "Lite ont i axeln"]) {
    expect(everything).not.toContain(hidden);
  }
  expect((await t.query(api.bookings.byToken, { token: bea.accessToken }))?.reference).toBe(
    bea.reference,
  );

  // Anything that isn't a booking's token finds nothing: another token, the reference, junk.
  for (const token of [
    `${anna.accessToken.slice(0, 42)}${anna.accessToken.endsWith("A") ? "B" : "A"}`,
    anna.reference,
    "",
    "x".repeat(500),
  ]) {
    expect(await t.query(api.bookings.byToken, { token })).toBeNull();
  }

  // What Sofie does shows on the page.
  await admin.mutation(api.bookings.markPaid, {
    bookingId: row._id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  expect(await t.query(api.bookings.byToken, { token: anna.accessToken })).toMatchObject({
    paidOn: "2027-01-12",
    payment: null,
    receiptNumber: "SBS-2027-0001",
    status: "paid",
  });
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, bea.reference))._id,
  });
  expect(await t.query(api.bookings.byToken, { token: bea.accessToken })).toMatchObject({
    paidOn: null,
    payment: null,
    receiptNumber: null,
    status: "cancelled",
  });
});

test("a booking's lifecycle state and admin notice follow it: reserved, the admins told, paid, cancelled", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  // Inserted, it is reserved, and the admins are due a word within 15 minutes.
  const inserted = await t.mutation(
    internal.bookings.insertBooking,
    startArgs(courseId, { participant: participant("Anna Andersson") }),
  );
  if (inserted.outcome !== "booked") {
    throw new Error("expected the booking");
  }
  const rowOf = async (id = inserted.bookingId) =>
    await t.run(async (ctx) => await ctx.db.get("bookings", id));
  const now = (await rowOf())?.createdAt ?? 0;
  expect(await rowOf()).toMatchObject({
    adminNoticeState: { kind: "pending", notifyBy: now + 15 * 60_000 },
    state: { kind: "reserved", since: now },
  });

  // Its confirmation went: the admins are told (then, before the machines), still reserved.
  vi.advanceTimersByTime(1000);
  const sentAt = Date.now();
  await t.mutation(internal.bookings.markEmailed, {
    bookingId: inserted.bookingId,
    email: "confirmation",
  });
  expect(await rowOf()).toMatchObject({
    adminNoticeState: { at: sentAt, kind: "sent" },
    state: { kind: "reserved", since: now },
  });
  // A second word of it changes nothing.
  vi.advanceTimersByTime(1000);
  await t.mutation(internal.bookings.markEmailed, {
    bookingId: inserted.bookingId,
    email: "confirmation",
  });
  expect((await rowOf())?.adminNoticeState).toStrictEqual({ at: sentAt, kind: "sent" });

  // `start` sends the confirmation itself.
  const bea = await bookingRow(
    t,
    (await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] })).reference,
  );
  expect(bea).toMatchObject({ adminNoticeState: { kind: "sent" }, state: { kind: "reserved" } });

  await admin.mutation(api.bookings.markPaid, {
    bookingId: inserted.bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  const paid = await rowOf();
  expect(paid?.state).toStrictEqual({ at: paid?.updatedAt, kind: "paid", receipt: paid?.receipt });
  expect(paid?.receipt).toMatchObject({ number: "SBS-2027-0001" });
  await admin.mutation(api.bookings.cancel, { bookingId: bea._id });
  const cancelled = await rowOf(bea._id);
  expect(cancelled?.state).toStrictEqual({ at: cancelled?.updatedAt, kind: "cancelled" });
});

test("the deploy step brings every booking's state and admin notice to their current shape, once", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await Promise.all(
    ["Anna Andersson", "Bea Berg", "Cecilia Carlsson", "Disa Dahl", "Ebba Ek", "Fia Falk"].map(
      async (name) => await book(t, { courseId, name, sessionIds: ["tue"] }),
    ),
  );
  const rows = await Promise.all(
    booked.map(async (booking) => await bookingRow(t, booking.reference)),
  );
  const [anna, bea, cecilia, disa, ebba, fia] = rows;
  if (!anna || !bea || !cecilia || !disa || !ebba || !fia) {
    throw new Error("expected six bookings");
  }
  await admin.mutation(api.bookings.markPaid, {
    bookingId: bea._id,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await admin.mutation(api.bookings.cancel, { bookingId: cecilia._id });
  const at = anna.createdAt;
  // As earlier code left them: none at all (Anna, Bea, Cecilia), the first shape (Disa,
  // Ebba, Fia: announced, confirmed, reserved with its deadline), and no admin notice.
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query("bookings").collect()) {
      await ctx.db.patch("bookings", row._id, { adminNoticeState: undefined, state: undefined });
    }
    await ctx.db.patch("bookings", disa._id, {
      state: { adminNotifiedAt: at + 1, kind: "announced", since: at },
    });
    await ctx.db.patch("bookings", ebba._id, {
      state: { adminNotifiedAt: at + 2, at: at + 2, kind: "confirmed" },
    });
    await ctx.db.patch("bookings", fia._id, {
      state: { kind: "reserved", notifyBy: at + 900_000, since: at },
    });
  });

  expect(await t.mutation(internal.bookings.backfillState, {})).toStrictEqual({ written: 6 });
  const after = Object.fromEntries(
    (await bookingRows(t)).map((row) => [row.reference, [row.state, row.adminNoticeState]]),
  );
  const paid = await bookingRow(t, bea.reference);
  expect(after).toStrictEqual({
    [anna.reference]: [
      { kind: "reserved", since: anna.createdAt },
      { at: anna.emails.confirmationSentAt, kind: "sent" },
    ],
    [bea.reference]: [
      { at: paid.updatedAt, kind: "paid", receipt: paid.receipt },
      { at: bea.emails.confirmationSentAt, kind: "sent" },
    ],
    [cecilia.reference]: [
      { at: (await bookingRow(t, cecilia.reference)).updatedAt, kind: "cancelled" },
      { at: cecilia.emails.confirmationSentAt, kind: "sent" },
    ],
    [disa.reference]: [
      { kind: "reserved", since: at },
      { at: at + 1, kind: "sent" },
    ],
    [ebba.reference]: [
      { kind: "reserved", since: ebba.createdAt },
      { at: at + 2, kind: "sent" },
    ],
    // Still due to hear of it: its deadline moves to the admin notice.
    [fia.reference]: [
      { kind: "reserved", since: at },
      { kind: "pending", notifyBy: at + 900_000 },
    ],
  });
  expect(await t.mutation(internal.bookings.backfillState, {})).toStrictEqual({ written: 0 });
});

test("a booking's page says the invoice comes by email until there is a bankgiro or Swish to pay to", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const payment = async () =>
    (await t.query(api.bookings.byToken, { token: anna.accessToken }))?.payment;

  // No seller details at all, then seller details without anywhere to pay.
  expect(await payment()).toBeNull();
  const nowhere: SellerPayment = { bankgiro: null, swish: null, termsDays: 10 };
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, payment: nowhere },
  });
  expect(await payment()).toBeNull();

  // Swish only, on 30 days: live, without a new booking.
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, payment: { ...nowhere, swish: "1231234567", termsDays: 30 } },
  });
  expect(await payment()).toEqual({
    amountSek: 1650,
    bankgiro: null,
    dueDate: "2027-02-11",
    reference: anna.reference,
    swish: "123 123 45 67",
  });
});

test("the confirmation and the receipt email link to the booking's page, and nothing else does", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await admin.mutation(api.bookings.markPaid, {
    bookingId: (await bookingRow(t, anna.reference))._id,
    method: "bankgiro",
    paidOn: "2027-01-12",
  });
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const [confirmation, notification, receipt] = emailsSent(env.log);
  const link = `/booking/${anna.accessToken}`;
  expect(confirmation?.text).toContain(link);
  expect(receipt?.text).toContain(link);
  // The seller has a bankgiro and Swish saved, so the confirmation says how to pay by when.
  expect(confirmation?.text).toContain(
    `Betala 1 650 kr till bankgiro 000-0000 eller Swish 070-174 06 99 senast 22 januari 2027, och märk betalningen med ${anna.reference}`,
  );
  // Sofie's notification is about the booking, not a key to it.
  expect(notification?.to).toBe("sofie@example.com");
  expect(notification?.text).not.toContain(anna.accessToken);
});

test("the confirmation and the receipt link exactly the days booked to a calendar, and only while the course is on the site", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue", "thu"] });
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["tue"] });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  // By id, not slug: an email is kept, and the id outlives a rename.
  const calendar = `http://localhost:3004/calendar/${courseId}`;

  const paid = async (reference: string) => {
    env.log.mockClear();
    await admin.mutation(api.bookings.markPaid, {
      bookingId: (await bookingRow(t, reference))._id,
      method: "swish",
      paidOn: "2027-01-12",
    });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    return emailsSent(env.log)[0]?.text ?? "";
  };

  // The three confirmations are sent concurrently: find Anna's by address.
  const annaConfirmation = emailsSent(env.log).find(
    (email) => email.to === participant("Anna Andersson").email,
  );
  const annaReceipt = await paid(anna.reference);
  for (const text of [annaConfirmation?.text ?? "", annaReceipt]) {
    expect(text).toContain(`(.ics): ${calendar}.ics?sessions=thu&lang=sv`);
    expect(text).toContain(`Google Kalender: ${calendar}/google/thu?lang=sv`);
    expect(text).not.toContain("/google/tue");
  }

  // Back to a draft, the course has no calendar to link to.
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "draft" } });
  expect(await paid(bea.reference)).not.toContain("/calendar/");
  // Nor once it is deleted.
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "open" } });
  await admin.mutation(api.courses.remove, { id: courseId });
  const ciaReceipt = await paid(cia.reference);
  expect(ciaReceipt).toContain("Tack");
  expect(ciaReceipt).not.toContain("/calendar/");
});

test("a receipt whose booked days the course no longer has links no calendar", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const bookingId = (await bookingRow(t, anna.reference))._id;
  // Never done from the admin (a booked day stays), but a row may say so.
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", bookingId, { sessionIds: ["gone"] });
  });
  env.log.mockClear();
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(emailsSent(env.log)[0]?.text).not.toContain("/calendar/");
});

test("the admins are told even when the booking's link can't be made: their email has none", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, anna.reference);
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      accessTokenEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });
  env.log.mockClear();

  await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: row._id });
  expect(emailsSent(env.log).map((email) => email.to)).toEqual(["sofie@example.com"]);
});

test("admins list every booking across courses, newest first, without personnummer or address", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const mammaId = await admin.mutation(api.courses.create, { course: mamma() });
  const tjejId = await admin.mutation(api.courses.create, {
    course: mamma({
      kind: "tjejtraning",
      slug: null,
      title: { en: "Women's muay thai", sv: "Tjejpasset" },
    }),
  });
  const orphanId = await admin.mutation(api.courses.create, { course: mamma({ slug: "borta" }) });
  const anna = await book(t, { courseId: mammaId, name: "Anna Andersson", sessionIds: ["tue"] });
  await tick(t, 60_000);
  // Thursday ticked first: the days come back in the order chosen.
  const bea = await book(t, { courseId: tjejId, name: "Bea Berg", sessionIds: ["thu", "tue"] });
  await tick(t, 60_000);
  await book(t, { courseId: orphanId, name: "Cia Ceder", sessionIds: ["tue"] });
  const annaId = (await bookingRow(t, anna.reference))._id;
  await admin.mutation(api.bookings.markPaid, {
    bookingId: annaId,
    method: "swish",
    paidOn: "2027-01-12",
  });
  await admin.mutation(api.courses.remove, { id: tjejId });
  // Never happens (courses are only soft-deleted): such a booking is left out.
  await t.run(async (ctx) => {
    await ctx.db.delete("courses", orphanId);
  });

  const listed = await admin.query(api.bookings.listAll, {});

  expect(listed).toEqual([
    {
      amountSek: 1650,
      course: {
        deleted: true,
        id: tjejId,
        kind: "tjejtraning",
        startDate: "2027-01-19",
        title: { en: "Women's muay thai", sv: "Tjejpasset" },
        weeks: 6,
      },
      createdAt: pinnedAt("2027-01-12T09:31:00.000Z"),
      id: (await bookingRow(t, bea.reference))._id,
      paidOn: null,
      participant: {
        email: "bea.berg@example.com",
        firstName: "Bea",
        lastName: "Berg",
        name: "Bea Berg",
      },
      paymentMethod: null,
      receiptNumber: null,
      reference: bea.reference,
      sessions: [
        { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
        {
          endTime: "11:00",
          id: "tue",
          note: { en: "Mums only", sv: "Bara mammor" },
          startTime: "10:00",
          weekday: 2,
        },
      ],
      status: "booked",
    },
    expect.objectContaining({
      course: expect.objectContaining({ deleted: false, id: mammaId }),
      id: annaId,
      paidOn: "2027-01-12",
      paymentMethod: "swish",
      receiptNumber: "SBS-2027-0001",
      reference: anna.reference,
      status: "paid",
    }),
  ]);
  const everything = JSON.stringify(listed);
  expect(everything).not.toContain(PERSONAL_NUMBER);
  expect(everything).not.toContain(STREET);
  expect(everything).not.toContain("v1.");
});

test("admins get the personnummer and address of the bookings an export names", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });
  const gone = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  const annaId = (await bookingRow(t, anna.reference))._id;
  const goneId = (await bookingRow(t, gone.reference))._id;
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", goneId);
  });

  // Only the ones asked for, each once; an id of no booking is left out.
  expect(
    await admin.query(api.bookings.personalData, { bookingIds: [annaId, goneId, annaId] }),
  ).toEqual([
    {
      address: { city: "Malmö", postalCode: "211 34", street: STREET },
      id: annaId,
      personalNumber: PERSONAL_NUMBER,
    },
  ]);
  expect(await admin.query(api.bookings.personalData, { bookingIds: [] })).toEqual([]);
});

test("a personnummer sealed with another key reads as missing, and the rest still lists", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await using _restore = makeResource({}, () => {
    error.mockRestore();
  });
  const booked = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await t.run(async (ctx) => {
    const row = await ctx.db.query("bookings").first();
    if (!row) {
      throw new Error("expected the booking");
    }
    await ctx.db.patch("bookings", row._id, {
      participant: {
        ...row.participant,
        personalNumberEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
      },
    });
  });

  const listed = await admin.query(api.bookings.listForCourse, { courseId });

  expect(listed).toMatchObject([
    { participant: { name: "Anna Andersson", personalNumber: null }, reference: booked.reference },
  ]);
  expect(error).toHaveBeenCalledWith("personal_data.unreadable", {
    what: `bookings.participant.personalNumber of ${booked.reference}`,
  });
});

test("a full day is refused, days are counted apart, and a cancelled booking frees its places", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: mamma({ spotsPerSession: 2 }),
  });
  expect(await spotsLeft(t)).toEqual({ thu: 2, tue: 2 });

  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue", "thu"] });
  expect(await spotsLeft(t)).toEqual({ thu: 1, tue: 0 });

  // Tuesday is full: alone or with Thursday, the booking is refused whole.
  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Cia Ceder", sessionIds: ["tue"] })),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: ["tue"],
    problems: ["SESSION_FULL"],
  });
  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Cia Ceder", sessionIds: ["thu", "tue"] })),
  ).toEqual({ code: "BOOKING_REJECTED", fullSessionIds: ["tue"], problems: ["SESSION_FULL"] });
  expect(await bookingRows(t)).toHaveLength(2);

  // Thursday still has a place, and then it is full too.
  await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  expect(await spotsLeft(t)).toEqual({ thu: 0, tue: 0 });
  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Disa Dal", sessionIds: ["tue", "thu"] })),
  ).toMatchObject({ fullSessionIds: ["tue", "thu"], problems: ["SESSION_FULL"] });

  // A paid booking keeps its place; a cancelled one gives it back.
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const bea = (await bookingRows(t))[1];
  if (!bea) {
    throw new Error("expected Bea's booking");
  }
  await admin.mutation(api.bookings.markPaid, {
    bookingId: bea._id,
    method: "bankgiro",
    paidOn: "2027-01-12",
  });
  expect(await spotsLeft(t)).toEqual({ thu: 0, tue: 0 });
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, anna.reference))._id,
  });
  expect(await spotsLeft(t)).toEqual({ thu: 0, tue: 1 });
  // The admin's counts say the same, per day, beside who has paid.
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    {
      booked: 1,
      courseId,
      paid: 1,
      sessions: [
        { id: "tue", spotsLeft: 1 },
        { id: "thu", spotsLeft: 0 },
      ],
    },
  ]);
  await book(t, { courseId, name: "Disa Dal", sessionIds: ["tue"] });
  expect(await spotsLeft(t)).toEqual({ thu: 0, tue: 0 });
});

test("the admin's counts include drafts, with their places all free", async () => {
  await using env = setup();
  const admin = await sofie(env.t);
  const draftId = await admin.mutation(api.courses.create, {
    course: mamma({
      slug: "jul-2026",
      spotsPerSession: 8,
      startDate: "2027-12-28",
      status: "draft",
    }),
  });

  expect(await admin.query(api.bookings.counts, {})).toEqual([
    {
      booked: 0,
      courseId: draftId,
      paid: 0,
      sessions: [
        { id: "tue", spotsLeft: 8 },
        { id: "thu", spotsLeft: 8 },
      ],
    },
  ]);
});

test("a course without a limit takes any number, and lowering a limit never shows less than zero", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  expect(await spotsLeft(t)).toEqual({ thu: null, tue: null });

  await admin.mutation(api.courses.update, { id: courseId, patch: { spotsPerSession: 1 } });

  expect(await spotsLeft(t)).toEqual({ thu: 1, tue: 0 });
  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Cia Ceder", sessionIds: ["tue"] })),
  ).toMatchObject({ fullSessionIds: ["tue"] });
});

test("start refuses a bad personnummer and address, with every reason, and stores nothing", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const base = participant("Anna Andersson");

  expect(
    await rejectionOf(
      t.action(
        api.bookings.start,
        startArgs(courseId, {
          participant: {
            ...base,
            address: { city: " ", postalCode: "2113", street: "" },
            personalNumber: "18900101-9803",
          },
        }),
      ),
    ),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: [
      "PERSONAL_NUMBER_INVALID",
      "ADDRESS_STREET_INVALID",
      "ADDRESS_POSTAL_CODE_INVALID",
      "ADDRESS_CITY_INVALID",
    ],
  });
  // Someone born tomorrow, on Stockholm's calendar, isn't booking today.
  expect(
    await rejectionOf(
      t.action(
        api.bookings.start,
        startArgs(courseId, { participant: { ...base, personalNumber: "20270113-0003" } }),
      ),
    ),
  ).toMatchObject({ problems: ["PERSONAL_NUMBER_INVALID"] });
  expect(
    await rejectionOf(
      t.action(api.bookings.start, startArgs(courseId, { sessionIds: ["tue", "fri"] })),
    ),
  ).toMatchObject({ problems: ["SESSION_UNKNOWN"] });
  expect(await rejectionOf(t.action(api.bookings.start, startArgs("not-an-id")))).toMatchObject({
    problems: ["COURSE_NOT_FOUND"],
  });
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "full" } });
  expect(await rejectionOf(t.action(api.bookings.start, startArgs(courseId)))).toMatchObject({
    problems: ["COURSE_NOT_OPEN"],
  });
  expect(await bookingRows(t)).toEqual([]);
});

test("one email address gets three bookings per ten minutes", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  for (let attempt = 0; attempt < 3; attempt++) {
    await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  }

  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] })),
  ).toEqual({ code: "BOOKING_REJECTED", fullSessionIds: [], problems: ["TOO_MANY_ATTEMPTS"] });
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });

  await tick(t, 10 * 60_000 + 1);
  await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  expect(await bookingRows(t)).toHaveLength(5);
});

test("the whole site takes thirty bookings a minute, then asks people to wait", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  for (let index = 0; index < 30; index++) {
    await book(t, { courseId, name: `Deltagare ${index}`, sessionIds: ["tue"] });
  }

  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] })),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["BUSY"],
  });
  await tick(t, 60_001);
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  expect(await bookingRows(t)).toHaveLength(31);
});

test("marking an email sent for a booking that is gone changes nothing", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", row._id);
  });

  expect(
    await t.mutation(internal.bookings.markEmailed, { bookingId: row._id, email: "confirmation" }),
  ).toBeNull();
  expect(await bookingRows(t)).toEqual([]);
});

test("a booking sends one confirmation and tells the admins, with no personnummer or address", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});
  await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  // The demo admin's address receives nothing, so it is left out.
  const sent = emailsSent(env.log);
  expect(sent.map((email) => email.to)).toEqual([
    "anna.andersson@example.com",
    "sofie@example.com",
  ]);
  const [confirmation, notification] = sent;
  for (const expected of [
    "Mammaträning vår",
    "Tisdagar 10:00–11:00",
    "Torsdagar 10:00–11:00",
    "19 januari 2027",
    "6 veckor",
    "Malmö Muay Thai, Barkgatan 9, Malmö",
    "1 650 kr",
    booked.reference,
    "@anna.tranar",
  ]) {
    expect(confirmation?.text).toContain(expected);
  }
  for (const expected of [
    "Anna Andersson",
    "anna.andersson@example.com",
    "Hälsa och skador: Lite ont i axeln",
    "Instagram: @anna.tranar",
    "Bebisens ålder: 4 månader",
  ]) {
    expect(notification?.text).toContain(expected);
  }
  // No seller details saved: the invoice comes by email.
  expect(confirmation?.text).toContain("Fakturan kommer från mig i ett separat mejl");
  const everything = JSON.stringify(sent);
  expect(everything).not.toContain(PERSONAL_NUMBER);
  expect(everything).not.toContain("9802");
  expect(everything).not.toContain(STREET);
  expect(everything).not.toContain("211 34");
  expect(everything).not.toContain("v1.");

  // Each is recorded as logged: a local backend sends nothing.
  const row = await bookingRow(t, booked.reference);
  expect(row.emails.confirmationSentAt).not.toBeNull();
  expect(await deliveries(t)).toEqual([
    { kind: "confirmation", resendId: null, status: "logged", to: "anna.andersson@example.com" },
    { kind: "notification", resendId: null, status: "logged", to: "sofie@example.com" },
  ]);
  // Running the notifications again, as a retry would, sends nothing more.
  await t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: row._id });
  expect(emailsSent(env.log)).toHaveLength(2);
});

test("a notification that can't be sent is logged by reference, doesn't stop the others, and fails the run", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  await signedInUser(t, { email: "kollega@example.com", isAdmin: true });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  // Local backends "send" by logging: Sofie's inbox is the one that fails.
  env.log.mockImplementation((_message, details) => {
    if (details?.to === "sofie@example.com") {
      throw new Error("mailbox unavailable");
    }
  });
  using failures = vi.spyOn(console, "error").mockImplementation(() => {});

  const booked = await bookedOf(t.action(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  await t.run(async (ctx) => {
    // Run the step by hand below, to see it fail.
    for (const job of await ctx.db.system.query("_scheduled_functions").collect()) {
      await ctx.scheduler.cancel(job._id);
    }
  });

  await expect(
    t.action(internal.bookingEmail.sendAdminNotifications, { bookingId: row._id }),
  ).rejects.toThrow(
    `Booking ${booked.reference}: couldn't send notification 1 of 2: mailbox unavailable`,
  );
  expect(failures.mock.calls).toEqual([
    ["booking.notification_failed", { reason: "mailbox unavailable", reference: booked.reference }],
  ]);
  expect(await deliveries(t)).toContainEqual({
    kind: "notification",
    resendId: null,
    status: "rejected",
    to: "sofie@example.com",
  });
  expect(emailsSent(env.log).map((email) => email.to)).toEqual([
    "anna.andersson@example.com",
    "sofie@example.com",
    "kollega@example.com",
  ]);
  expect((await bookingRow(t, booked.reference)).emails.confirmationSentAt).not.toBeNull();
});

test("a confirmation that can't be sent undoes the booking, with Resend's reason in the log", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  env.log.mockImplementation((_message, details) => {
    if (details?.to === "anna.andersson@example.com") {
      throw new Error("Resend rejected the message (403): validation_error: domain not verified");
    }
  });
  using failures = vi.spyOn(console, "error").mockImplementation(() => {});

  expect(await rejectionOf(t.action(api.bookings.start, startArgs(courseId)))).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["CONFIRMATION_NOT_SENT"],
  });
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  expect(failures.mock.calls).toEqual([
    [
      "booking.confirmation_failed",
      {
        reason: "Resend rejected the message (403): validation_error: domain not verified",
        reference: expect.stringMatching(/^[A-Z0-9]{6}$/),
      },
    ],
    [
      "Error when running scheduled function bookings:reportUnsentConfirmation",
      expect.objectContaining({
        message: expect.stringMatching(
          /^Confirmation not sent for booking [A-Z0-9]{6}: Resend rejected the message \(403\): validation_error: domain not verified$/,
        ),
      }),
    ],
  ]);
  // Nobody is told about a booking that isn't there.
  expect(emailsSent(env.log).map((email) => email.to)).toEqual(["anna.andersson@example.com"]);
  expect(await bookingRows(t)).toEqual([]);
  expect(await deliveries(t)).toEqual([]);
});

test("the confirmation is written in the language the participant booked in", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  await bookedOf(
    t.action(api.bookings.start, startArgs(courseId, { locale: "en", sessionIds: ["tue"] })),
  );
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const [confirmation, notification] = emailsSent(env.log);
  expect(confirmation?.subject).toContain("Postnatal training, spring");
  expect(confirmation?.text).toContain("Tuesdays 10:00–11:00 (Mums only)");
  expect(confirmation?.text).toContain("SEK 960");
  // Sofie's copy is always in Swedish.
  expect(notification?.subject).toContain("Mammaträning vår");
});

test("a single class is confirmed by its date, never as one week of Tuesdays", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: mamma({
      kind: "tjejtraning",
      prices: [{ amountSek: 150, sessionsPerWeek: 1 }],
      sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
      slug: "enstaka-pass",
      spotsPerSession: 1,
      startDate: "2027-02-02",
      title: { en: "Single class", sv: "Enstaka pass" },
      weeks: 1,
    }),
  });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });

  for (const locale of ["sv", "en"] as const) {
    const booked = await bookedOf(
      t.action(api.bookings.start, startArgs(courseId, { locale, sessionIds: ["tue"] })),
    );
    expect(booked).toMatchObject({ amountSek: 150, course: { weeks: 1 }, sessionsPerWeek: 1 });
    const row = await bookingRow(t, booked.reference);
    await admin.mutation(api.bookings.markPaid, {
      bookingId: row._id,
      method: "swish",
      paidOn: "2027-01-12",
    });
    // One place: free it for the next language.
    await t.run(async (ctx) => {
      await ctx.db.patch("bookings", row._id, { status: "cancelled" });
    });
  }
  await t.finishAllScheduledFunctions(vi.runAllTimers);

  const sent = emailsSent(env.log);
  expect(sent).toHaveLength(6);
  const everything = sent.map((email) => `${email.subject}\n${email.text}`).join("\n");
  expect(everything).toContain("Tisdag 2 februari 2027 18:00–19:15");
  expect(everything).toMatch(/Tuesday,? 2 February 2027 18:00–19:15/);
  expect(everything).not.toMatch(/\b1 veckor|\b1 weeks|\b1 vecka\b|Tisdagar|Tuesdays/);
});

test("marking paid issues receipts numbered without gaps, once each", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, {
    seller: {
      ...DEMO_SELLER,
      organisationNumber: "18900102-9819",
      vat: { ratePercent: 6, registered: true },
    },
  });
  const disa = await book(t, { courseId, name: "Disa Dal", sessionIds: ["thu"] });
  await tick(t, 1000);
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  await tick(t, 1000);
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  await tick(t, 1000);
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue", "thu"] });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  const idOf = async (reference: string) => (await bookingRow(t, reference))._id;
  expect(await receiptCounters(t)).toEqual([]);

  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: await idOf(anna.reference),
      method: "bankgiro",
      paidOn: "2027-01-11",
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "SBS-2027-0001" });

  // A cancelled booking can't be paid, and a bad date is refused: neither takes a number.
  await admin.mutation(api.bookings.cancel, { bookingId: await idOf(bea.reference) });
  expect(
    await errorData(
      admin.mutation(api.bookings.markPaid, {
        bookingId: await idOf(bea.reference),
        method: "bankgiro",
        paidOn: "2027-01-11",
      }),
    ),
  ).toEqual({ code: "BOOKING_CANCELLED" });
  for (const paidOn of ["2027-02-30", "11/1 2027", "2027-01-13"]) {
    expect(
      await errorData(
        admin.mutation(api.bookings.markPaid, {
          bookingId: await idOf(cia.reference),
          method: "swish",
          paidOn,
        }),
      ),
    ).toEqual({ code: "PAID_ON_INVALID" });
  }
  expect(await receiptCounters(t)).toEqual([[2027, 2]]);

  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: await idOf(cia.reference),
      method: "swish",
      paidOn: "2027-01-12",
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "SBS-2027-0002" });

  // Marking Anna paid again, even with other details, changes nothing.
  const before = await bookingRow(t, anna.reference);
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: before._id,
      method: "other",
      paidOn: "2027-01-12",
    }),
  ).toEqual({ alreadyPaid: true, receiptNumber: "SBS-2027-0001" });
  expect(await bookingRow(t, anna.reference)).toEqual(before);

  // Money that arrived last year belongs to last year's series.
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: await idOf(disa.reference),
      method: "other",
      paidOn: "2026-12-30",
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "SBS-2026-0001" });
  expect(await receiptCounters(t)).toEqual([
    [2027, 3],
    [2026, 2],
  ]);

  expect(before).toMatchObject({
    receipt: {
      amountSek: 1650,
      bookingReference: anna.reference,
      buyerName: "Anna Andersson",
      item: { sessionCount: 12, sessionsPerWeek: 2, weeks: 6 },
      number: "SBS-2027-0001",
      payment: { method: "bankgiro", paidOn: "2027-01-11" },
      seller: { name: DEMO_SELLER.name },
      vat: { ratePercent: 6, registered: true, vatSek: 93.4 },
    },
    status: "paid",
  });
  // The seller's number is sealed on the stored receipt too.
  expect(JSON.stringify(await bookingRows(t))).not.toContain("900102-9819");
  expect(before.receipt?.seller.organisationNumberEncrypted).toMatch(/^v1\./);

  const listed = await admin.query(api.bookings.listForCourse, { courseId });
  expect(
    listed?.map((booking) => [
      booking.participant.name,
      booking.status,
      booking.receiptNumber,
      booking.paidOn,
      booking.paymentMethod,
    ]),
  ).toEqual([
    ["Anna Andersson", "paid", "SBS-2027-0001", "2027-01-11", "bankgiro"],
    ["Bea Berg", "cancelled", null, null, null],
    ["Cia Ceder", "paid", "SBS-2027-0002", "2027-01-12", "swish"],
    ["Disa Dal", "paid", "SBS-2026-0001", "2026-12-30", "other"],
  ]);
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 0, courseId, paid: 3, sessions: NO_LIMIT_DAYS },
  ]);
});

test("each receipt is emailed once, with the seller's number readable and no personnummer", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, organisationNumber: "18900102-9819" },
  });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue", "thu"] });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  env.log.mockClear();
  const bookingId = (await bookingRow(t, anna.reference))._id;

  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  });
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await t.action(internal.bookingEmail.sendReceiptEmail, { bookingId });

  const sent = emailsSent(env.log);
  expect(sent.map((email) => email.to)).toEqual(["anna.andersson@example.com"]);
  for (const expected of [
    "SBS-2027-0001",
    DEMO_SELLER.name,
    "900102-9819",
    "Anna Andersson",
    "1 650,00 kr",
    "11 januari 2027",
    "Bankgiro",
    anna.reference,
  ]) {
    expect(sent[0]?.text).toContain(expected);
  }
  const everything = JSON.stringify(sent);
  expect(everything).not.toContain(PERSONAL_NUMBER);
  expect(everything).not.toContain(STREET);
  expect((await bookingRow(t, anna.reference)).emails.receiptSentAt).not.toBeNull();
});

test("a receipt keeps what it said when the course and the seller change afterwards", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  });
  const issued = (await bookingRow(t, anna.reference)).receipt;

  await admin.mutation(api.courses.update, {
    id: courseId,
    patch: { title: { en: "Renamed", sv: "Omdöpt" }, weeks: 8 },
  });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, name: "Ett annat namn", organisationNumber: "18900102-9819" },
  });

  expect((await bookingRow(t, anna.reference)).receipt).toEqual(issued);
});

test("no receipt is issued until the seller details are saved", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  const pay = () =>
    admin.mutation(api.bookings.markPaid, { bookingId, method: "bankgiro", paidOn: "2027-01-11" });

  expect(await errorData(pay())).toEqual({ code: "SELLER_MISSING" });
  expect(await bookingRow(t, anna.reference)).toMatchObject({ receipt: null, status: "booked" });
  expect(await receiptCounters(t)).toEqual([]);

  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  expect(await pay()).toEqual({ alreadyPaid: false, receiptNumber: "SBS-2027-0001" });
});

test("a paid booking can't be cancelled, and cancelling twice changes nothing", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  const annaId = (await bookingRow(t, anna.reference))._id;
  const beaId = (await bookingRow(t, bea.reference))._id;
  await admin.mutation(api.bookings.markPaid, {
    bookingId: annaId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  });

  expect(await errorData(admin.mutation(api.bookings.cancel, { bookingId: annaId }))).toEqual({
    code: "BOOKING_PAID",
  });
  expect((await bookingRow(t, anna.reference)).status).toBe("paid");

  await t.finishAllScheduledFunctions(vi.runAllTimers);
  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  const cancelled = await bookingRow(t, bea.reference);
  await tick(t, 1000);
  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  expect(await bookingRow(t, bea.reference)).toEqual(cancelled);
  expect(cancelled.status).toBe("cancelled");
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 0, courseId, paid: 1, sessions: NO_LIMIT_DAYS },
  ]);

  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", beaId);
  });
  expect(await errorData(admin.mutation(api.bookings.cancel, { bookingId: beaId }))).toEqual({
    code: "BOOKING_NOT_FOUND",
  });
  expect(
    await errorData(
      admin.mutation(api.bookings.markPaid, {
        bookingId: beaId,
        method: "bankgiro",
        paidOn: "2027-01-11",
      }),
    ),
  ).toEqual({ code: "BOOKING_NOT_FOUND" });
});

test("only admins read bookings, mark them paid or cancel them", async () => {
  await using env = setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });

  const paid: FunctionArgs<typeof api.bookings.markPaid> = {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  };

  for (const caller of [t, visitor]) {
    expect(await caller.query(api.bookings.listForCourse, { courseId })).toBeNull();
    expect(await caller.query(api.bookings.counts, {})).toBeNull();
    expect(await caller.query(api.bookings.listAll, {})).toBeNull();
    expect(await caller.query(api.bookings.personalData, { bookingIds: [bookingId] })).toBeNull();
  }
  await expect(t.mutation(api.bookings.markPaid, paid)).rejects.toThrow("Not authenticated");
  await expect(t.mutation(api.bookings.cancel, { bookingId })).rejects.toThrow("Not authenticated");
  await expect(visitor.mutation(api.bookings.markPaid, paid)).rejects.toThrow("Not authorized");
  await expect(visitor.mutation(api.bookings.cancel, { bookingId })).rejects.toThrow(
    "Not authorized",
  );
  expect(await bookingRow(t, anna.reference)).toMatchObject({ receipt: null, status: "booked" });
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 1, courseId, paid: 0, sessions: NO_LIMIT_DAYS },
  ]);
});
