import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { makeFunctionReference } from "convex/server";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import type { BookingRejection } from "../src/bookingRules";
import { DEMO_SELLER } from "../src/demoData";
import type { SellerPayment } from "../src/payment";
import { api, internal } from "./_generated/api";
import { bookingRateLimiter } from "./bookings";
import type { BookingAdminError } from "./bookings";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  addSigningKey,
  bookedOf,
  keepAppIdsApart,
  modules,
  registerComponents,
  rejectionOf,
  signedInUser,
} from "./test.setup";

/**
 * A backend on 12 January 2027 with fake timers (scheduled emails run only
 * when a test lets them) and `console.log` captured, which is where local
 * backends "send" email.
 */
async function setup() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-12T09:30:00.000Z"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const t = convexTest(schema, modules);
  registerComponents(t);
  await keepAppIdsApart(t);
  return makeResource({ log, t }, () => {
    log.mockRestore();
    vi.useRealTimers();
  });
}

type TestConvex = Awaited<ReturnType<typeof setup>>["t"];

/**
 * Runs what is scheduled for the next minute, one due time after the next
 * (`advanceTime`): each email's attempt answers long before its 15-minute
 * `ATTEMPT_STALLED` timer, as it does live (`vi.runAllTimers` would fire both at once).
 */
async function runAll(t: TestConvex) {
  await advanceTime(t, 60_000);
}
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
    email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`,
    firstName,
    lastName: rest.join(" "),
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
  return await t.mutation(
    api.bookings.start,
    startArgs(opts.courseId, { participant: participant(opts.name), sessionIds: opts.sessionIds }),
  );
}

/** Books `name` onto `sessionIds` of the course, and runs its confirmation's first attempt. */
async function book(t: TestConvex, opts: Attempt) {
  const booked = await bookedOf(tryToBook(t, opts));
  await advanceTime(t, 1);
  return booked;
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

function emailsSent(log: Awaited<ReturnType<typeof setup>>["log"]) {
  return log.mock.calls.flatMap(([message, details]) =>
    message === "email.fake_delivery" ? [details] : [],
  );
}

/** Every email delivery recorded, oldest first, without its timestamps. */
async function deliveries(t: TestConvex) {
  const rows = await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect());
  return rows.map((row) => ({
    kind: row.kind,
    resendId: "resendId" in row.state ? row.state.resendId : null,
    status: row.state.kind,
    to: row.to,
  }));
}

async function spotsLeft(t: TestConvex) {
  const [course] = await t.query(api.courses.listPublic, {});
  return Object.fromEntries(
    (course?.sessions ?? []).map((session) => [session.id, session.spotsLeft]),
  );
}

test("a booking is priced from the course and answered once, without the address", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const confirmation = await bookedOf(
    t.mutation(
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

  // One day costs the course's price for one day, whatever the browser says.
  const oneDay = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });
  expect(oneDay).toMatchObject({ amountSek: 960, sessionsPerWeek: 1 });
  expect(oneDay.sessions.map((session) => session.id)).toEqual(["thu"]);
});

test("a booking needs both boxes ticked, and stores only what the form asks", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const unticked = [
    { ...startArgs(courseId), acceptedResponsibility: false },
    { ...startArgs(courseId), acceptedTerms: false },
  ];
  // Untyped, as a browser's request is: the point is one the validator refuses.
  const untypedStart = makeFunctionReference<"mutation">("bookings:start");
  for (const args of unticked) {
    await expect(t.mutation(untypedStart, args)).rejects.toThrow("Expected `true`, got `false`");
  }
  expect(await bookingRows(t)).toEqual([]);

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  expect(row.details).toEqual({
    babyAge: "4 månader",
    health: "Lite ont i axeln",
    instagramHandle: "anna.tranar",
  });
  expect(Object.keys(row.participant).toSorted()).toEqual([
    "email",
    "firstName",
    "lastName",
    "name",
  ]);
});

test("a booking made before the form changed still lists, its note shown as health", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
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

test("an admin lists a course's bookings, newest first", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const first = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await tick(t, 60_000);
  const second = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });
  // The fake sender's webhook events say each email was delivered.
  await runAll(t);

  const rows = await bookingRows(t);

  const listed = await admin.query(api.bookings.listForCourse, { courseId });
  expect(listed?.map((booking) => booking.reference)).toEqual([second.reference, first.reference]);
  expect(listed?.[1]).toEqual({
    amountSek: 960,
    confirmationEmailedAt: expect.any(Number),
    createdAt: pinnedAt("2027-01-12T09:30:00.000Z"),
    details: startArgs(courseId).details,
    emails: [
      {
        attempts: 1,
        kind: "confirmation",
        problem: null,
        status: "delivered",
        statusAt: expect.any(Number),
        to: "anna.andersson@example.com",
      },
      {
        attempts: 1,
        kind: "notification",
        problem: null,
        status: "delivered",
        statusAt: expect.any(Number),
        to: "sofie@example.com",
      },
    ],
    id: rows[0]?._id,
    letInFree: null,
    locale: "sv",
    paidOn: null,
    participant: {
      // Always empty: an admin page from before reads it (Schema changes).
      address: { city: "", postalCode: "", street: "" },
      email: "anna.andersson@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      name: "Anna Andersson",
      personalNumber: null,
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

test("an admin opens one booking by its reference, which works like any other once its course is deleted", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  await runAll(t);
  const open = async (reference: string) =>
    await admin.query(api.bookings.byReference, { reference });

  const listed = await admin.query(api.bookings.listForCourse, { courseId });
  expect(await open(anna.reference)).toEqual({
    ...listed?.find((booking) => booking.reference === anna.reference),
    course: {
      deleted: false,
      id: courseId,
      kind: "mammatraning",
      startDate: "2027-01-19",
      title: mamma().title,
      weeks: 6,
    },
    sessions: [mamma().sessions[1]],
  });
  expect(await open("NOSUCH")).toBeNull();

  await admin.mutation(api.courses.remove, { id: courseId });
  expect(await open(anna.reference)).toMatchObject({ course: { deleted: true }, status: "booked" });
  await admin.mutation(api.bookings.markPaid, {
    bookingId: (await bookingRow(t, anna.reference))._id,
    method: "swish",
    paidOn: "2027-01-11",
    receiptSequence: null,
  });
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, bea.reference))._id,
  });
  expect(await open(anna.reference)).toMatchObject({ receiptNumber: "2027-001", status: "paid" });
  expect(await open(bea.reference)).toMatchObject({ status: "cancelled" });
});

test("a booking's token opens its own page, live, with nothing sensitive in it", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });

  // 256 bits as base64url; only its hash and a sealed copy are stored.
  expect(anna.accessToken).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(anna.accessToken).not.toBe(bea.accessToken);
  const row = await bookingRow(t, anna.reference);
  expect(row.accessTokenHash).toMatch(/^[0-9a-f]{64}$/);
  expect(row.accessTokenEncrypted).toMatch(/^v1\./);
  expect(JSON.stringify(await bookingRows(t))).not.toContain(anna.accessToken);

  // The fake sender's webhook events say the confirmation was delivered.
  await runAll(t);
  // No sign-in: the token is the key.
  const page = await t.query(api.bookings.byToken, { token: anna.accessToken });
  const { accessToken: _token, ...confirmed } = anna;
  // While it waits to be paid, it says how: the seller's bankgiro and Swish, ten days from booking.
  expect(page).toEqual({
    ...confirmed,
    confirmation: "delivered",
    paidOn: null,
    payment: {
      amountSek: 1650,
      bankgiro: "000-0000",
      dueDate: "2027-01-22",
      reference: anna.reference,
      swish: "070-174 06 99",
    },
    receiptNumber: null,
    // Delivered: confirmed ("Du är bokad!"), so no other address is offered.
    canChangeEmail: false,
    status: "confirmed",
  });
  const everything = JSON.stringify(page);
  expect(everything).not.toContain("Lite ont i axeln");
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
    receiptSequence: null,
  });
  expect(await t.query(api.bookings.byToken, { token: anna.accessToken })).toMatchObject({
    paidOn: "2027-01-12",
    payment: null,
    receiptNumber: "2027-001",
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

test("a booking's page says the invoice comes by email until there is a bankgiro or Swish to pay to", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await runAll(t);
  await admin.mutation(api.bookings.markPaid, {
    bookingId: (await bookingRow(t, anna.reference))._id,
    method: "bankgiro",
    paidOn: "2027-01-12",
    receiptSequence: null,
  });
  await runAll(t);

  const [confirmation, notification, receipt] = emailsSent(env.log);
  // In the language it was booked in, whatever the browser that opens it says.
  const link = `/booking/${anna.accessToken}?lang=sv`;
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue", "thu"] });
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["tue"] });
  await runAll(t);
  // By id, not slug: an email is kept, and the id outlives a rename.
  const calendar = `http://localhost:3004/calendar/${courseId}`;

  const paid = async (reference: string) => {
    env.log.mockClear();
    await admin.mutation(api.bookings.markPaid, {
      bookingId: (await bookingRow(t, reference))._id,
      method: "swish",
      paidOn: "2027-01-12",
      receiptSequence: null,
    });
    await runAll(t);
    return emailsSent(env.log)[0]?.text ?? "";
  };

  // The three confirmations are sent concurrently: find Anna's by address.
  const annaConfirmation = emailsSent(env.log).find(
    (email) => email.to === participant("Anna Andersson").email,
  );
  const annaReceipt = await paid(anna.reference);
  for (const text of [annaConfirmation?.text ?? "", annaReceipt]) {
    expect(text).toContain(`Öppna i kalendern: ${calendar}.ics?sessions=thu&lang=sv`);
    expect(text).not.toContain("/google/");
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  await runAll(t);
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
    receiptSequence: null,
  });
  await runAll(t);
  expect(emailsSent(env.log)[0]?.text).not.toContain("/calendar/");
});

test("the admins are told even when the booking's link can't be made: their email has none", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, anna.reference);
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      accessTokenEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });
  env.log.mockClear();

  // The confirmation can't be written: that settles it, so the admins hear of it at once.
  await runAll(t);
  expect(emailsSent(env.log).map((email) => email.to)).toEqual(["sofie@example.com"]);
  expect(emailsSent(env.log)[0]?.text).toContain("Bekräftelsen kom inte fram till");
});

test("admins list every booking across courses, newest first, without the address", async () => {
  await using env = await setup();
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
    receiptSequence: null,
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
      receiptNumber: "2027-001",
      reference: anna.reference,
      status: "paid",
    }),
  ]);
  expect(JSON.stringify(listed)).not.toContain("v1.");
});

test("an admin page from before asking for addresses for an export gets none", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const annaId = (await bookingRow(t, anna.reference))._id;

  // `[]`: its export gives every booking empty address cells.
  expect(await admin.query(api.bookings.personalData, { bookingIds: [annaId] })).toEqual([]);
});

test("a booking page from before the form stopped asking for an address still books, and the address isn't kept", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const args = startArgs(courseId);

  const booked = await bookedOf(
    t.mutation(api.bookings.start, {
      ...args,
      participant: {
        ...args.participant,
        address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
      },
    }),
  );

  const row = await bookingRow(t, booked.reference);
  expect(row.participant).not.toHaveProperty("address");
  expect(JSON.stringify(row)).not.toContain("Hemliga");
});

test("a booking page from before the form stopped asking still books, and its personnummer isn't kept", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const args = startArgs(courseId);

  const booked = await bookedOf(
    t.mutation(api.bookings.start, {
      ...args,
      participant: { ...args.participant, personalNumber: "18900101-9802" },
    }),
  );

  const row = await bookingRow(t, booked.reference);
  expect(row.participant).not.toHaveProperty("personalNumberEncrypted");
  expect(JSON.stringify(row)).not.toContain("9802");
});

test("a booking stored with a personnummer and an address, from before the form stopped asking, still lists without them", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const row = await bookingRow(t, booked.reference);
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      participant: {
        ...row.participant,
        address: { city: "Malmö", postalCode: "211 34", street: "Hemliga gatan 7" },
        personalNumberEncrypted: "v1.AAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAA",
      },
    });
  });

  const [listed] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(listed?.reference).toBe(booked.reference);
  // `null`, which an admin page from before shows as "can't be read".
  expect(listed?.participant.personalNumber).toBeNull();
  // Empty, which an admin page from before shows as blank lines.
  expect(listed?.participant.address).toEqual({ city: "", postalCode: "", street: "" });
  expect(await admin.query(api.bookings.personalData, { bookingIds: [row._id] })).toEqual([]);
});

/** How many times a purge of the course pages was asked for (`cdnPurge.ts`'s mark version). */
async function coursePurges(t: TestConvex) {
  const marks = await t.run(async (ctx) => await ctx.db.query("cdnPurgeTags").collect());
  return marks.find((mark) => mark.tag === "courses")?.version ?? 0;
}

test("a day that fills up or gets a place back purges the cached pages; other bookings don't", async () => {
  await using env = await setup();
  const t = env.t;
  // A deployed site has a CDN to purge; its flush is never let run here.
  using _siteUrl = makeResource(vi.stubEnv("SITE_URL", "https://strongbysofie.se"), () => {
    vi.unstubAllEnvs();
  });
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: mamma({ spotsPerSession: 2 }),
  });
  const published = await coursePurges(t);

  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  expect(await coursePurges(t)).toBe(published);

  // Tuesday's last place.
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue", "thu"] });
  expect(await coursePurges(t)).toBe(published + 1);

  // Thursday's last place.
  await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  expect(await coursePurges(t)).toBe(published + 2);

  // Cancelling Anna gives Tuesday a place again.
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, anna.reference))._id,
  });
  expect(await coursePurges(t)).toBe(published + 3);
});

test("a full day is refused, days are counted apart, and a cancelled booking frees its places", async () => {
  await using env = await setup();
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
    receiptSequence: null,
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
      free: 0,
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
  await using env = await setup();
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
      free: 0,
      paid: 0,
      sessions: [
        { id: "tue", spotsLeft: 8 },
        { id: "thu", spotsLeft: 8 },
      ],
    },
  ]);
});

test("a course without a limit takes any number, and lowering a limit never shows less than zero", async () => {
  await using env = await setup();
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

test("start refuses a bad name and email, with every reason, and stores nothing", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const base = participant("Anna Andersson");

  expect(
    await rejectionOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, {
          participant: { ...base, email: "nope", firstName: " " },
        }),
      ),
    ),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["FIRST_NAME_INVALID", "EMAIL_INVALID"],
  });
  expect(
    await rejectionOf(
      t.mutation(api.bookings.start, startArgs(courseId, { sessionIds: ["tue", "fri"] })),
    ),
  ).toMatchObject({ problems: ["SESSION_UNKNOWN"] });
  expect(await rejectionOf(t.mutation(api.bookings.start, startArgs("not-an-id")))).toMatchObject({
    problems: ["COURSE_NOT_FOUND"],
  });
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "full" } });
  expect(await rejectionOf(t.mutation(api.bookings.start, startArgs(courseId)))).toMatchObject({
    problems: ["COURSE_NOT_OPEN"],
  });
  expect(await bookingRows(t)).toEqual([]);
});

test("start takes late joiners until the last class, then refuses a course still marked open", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  // Tuesdays and Thursdays for six weeks: the last class is on Thursday 25 February.
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  vi.setSystemTime(new Date("2027-02-25T20:00:00.000Z"));
  expect(
    await t.mutation(api.bookings.start, startArgs(courseId, { sessionIds: ["thu"] })),
  ).toMatchObject({ outcome: "booked" });

  // Midnight in Stockholm: nobody marked it closed, but the round is over.
  vi.setSystemTime(new Date("2027-02-25T23:00:00.000Z"));
  expect(
    await rejectionOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, { participant: participant("Bea Berg"), sessionIds: ["thu"] }),
      ),
    ),
  ).toEqual({ code: "BOOKING_REJECTED", fullSessionIds: [], problems: ["COURSE_ENDED"] });
  expect(await bookingRows(t)).toHaveLength(1);
});

test("one email address gets three bookings per ten minutes", async () => {
  await using env = await setup();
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  // Twenty-nine bookings' worth of the site's minute, then the thirtieth for real.
  await t.run(async (ctx) => {
    await bookingRateLimiter.limit(ctx, "bookingsSiteWide", { count: 29 });
  });
  await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });

  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] })),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["BUSY"],
  });
  await tick(t, 60_001);
  await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  expect(await bookingRows(t)).toHaveLength(2);
});

test("an attempt recorded for a booking that is gone changes no booking", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const confirmationId = await t.run(async (ctx) => {
    // Never done by the app: its booking goes before the confirmation's first attempt answers.
    for (const booking of await ctx.db.query("bookings").collect()) {
      await ctx.db.delete("bookings", booking._id);
    }
    return (await ctx.db.query("bookingEmails").first())?._id;
  });
  if (!confirmationId) {
    throw new Error("expected the confirmation");
  }

  await t.mutation(internal.emailDeliveries.recordAttempt, {
    deliveryId: confirmationId,
    outcome: { failure: "recipient", reason: "refused", result: "failed", retryAfterMs: null },
  });
  expect(await bookingRows(t)).toEqual([]);
  // Nobody to notify: the admins hear of no booking that isn't there.
  expect(await deliveries(t)).toEqual([
    { kind: "confirmation", resendId: null, status: "rejected", to: "anna.andersson@example.com" },
  ]);
});

test("a booking sends one confirmation and tells the admins, with no address", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await addSigningKey(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});
  await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await runAll(t);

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
  // No seller details saved: how to pay comes by email.
  expect(confirmation?.text).toContain("Jag mejlar dig separat om hur du betalar");
  const everything = JSON.stringify(sent);
  expect(everything).not.toContain("v1.");

  // Each is delivered, as the fake sender's webhook events say: nothing reached Resend.
  const row = await bookingRow(t, booked.reference);
  expect(row.emails.confirmationSentAt).not.toBeNull();
  const fakeId = expect.stringMatching(/^fake_/u);
  expect(await deliveries(t)).toEqual([
    {
      kind: "confirmation",
      resendId: fakeId,
      status: "delivered",
      to: "anna.andersson@example.com",
    },
    { kind: "notification", resendId: fakeId, status: "delivered", to: "sofie@example.com" },
  ]);
  // Running an attempt again, as a repeated job would, sends nothing more.
  const ids = await t.run(async (ctx) => await ctx.db.query("bookingEmails").collect());
  for (const delivery of ids) {
    await t.action(internal.bookingEmail.attempt, { deliveryId: delivery._id });
  }
  expect(emailsSent(env.log)).toHaveLength(2);
});

test("a notification that can't be written is logged by reference, doesn't stop the others, and is reported", async () => {
  await using env = await setup();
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

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await runAll(t);

  // One error-level log line, which reaches Sentry Logs; nothing throws.
  expect(failures.mock.calls.map(([message]) => message)).toEqual(["booking.email_not_sent"]);
  expect(failures.mock.calls[0]?.[1]).toEqual({
    attempt: 1,
    email: "notification",
    failure: "payload",
    message: `Booking ${booked.reference}: notification not sent, and not tried again: mailbox unavailable`,
    reason: "mailbox unavailable",
    reference: booked.reference,
    status: "rejected",
  });
  expect(await deliveries(t)).toContainEqual({
    kind: "notification",
    resendId: null,
    status: "rejected",
    to: "sofie@example.com",
  });
  expect(
    emailsSent(env.log)
      .map((email) => email.to)
      .toSorted(),
  ).toEqual(["anna.andersson@example.com", "kollega@example.com", "sofie@example.com"]);
  expect((await bookingRow(t, booked.reference)).emails.confirmationSentAt).not.toBeNull();
});

test("a confirmation that can't be written keeps the booking: Sofie gets a to-do, Sentry the reason", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  env.log.mockImplementation((_message, details) => {
    if (details?.to === "anna.andersson@example.com") {
      throw new Error("template broke");
    }
  });
  using failures = vi.spyOn(console, "error").mockImplementation(() => {});

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await runAll(t);

  // One error-level log line, which reaches Sentry Logs; nothing throws.
  expect(failures.mock.calls.map(([message]) => message)).toEqual(["booking.email_not_sent"]);
  // The admins are told about the booking all the same: it failing settles it.
  expect(emailsSent(env.log).map((email) => email.to)).toEqual([
    "anna.andersson@example.com",
    "sofie@example.com",
  ]);
  expect((await bookingRow(t, booked.reference)).emails.confirmationSentAt).toBeNull();
  expect(await admin.query(api.bookings.emailProblems, {})).toEqual([
    expect.objectContaining({
      kind: "confirmation",
      problem: "template broke",
      status: "rejected",
    }),
  ]);
});

test("the confirmation is written in the language the participant booked in", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  await bookedOf(
    t.mutation(api.bookings.start, startArgs(courseId, { locale: "en", sessionIds: ["tue"] })),
  );
  await runAll(t);

  const [confirmation, notification] = emailsSent(env.log);
  expect(confirmation?.subject).toContain("Postnatal training, spring");
  expect(confirmation?.text).toContain("Tuesdays 10:00–11:00 (Mums only)");
  expect(confirmation?.text).toContain("SEK 960");
  // Sofie's copy is always in Swedish.
  expect(notification?.subject).toContain("Mammaträning vår");
});

test("a single class is confirmed by its date, never as one week of Tuesdays", async () => {
  await using env = await setup();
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
      t.mutation(api.bookings.start, startArgs(courseId, { locale, sessionIds: ["tue"] })),
    );
    expect(booked).toMatchObject({ amountSek: 150, course: { weeks: 1 }, sessionsPerWeek: 1 });
    const row = await bookingRow(t, booked.reference);
    // Its confirmation and the admins' notification, then its receipt.
    await runAll(t);
    await admin.mutation(api.bookings.markPaid, {
      bookingId: row._id,
      method: "swish",
      paidOn: "2027-01-12",
      receiptSequence: null,
    });
    await runAll(t);
    // One place: free it for the next language (round the machine, keeping the receipt sent).
    await t.run(async (ctx) => {
      await ctx.db.patch("bookings", row._id, {
        state: { at: Date.now(), kind: "cancelled" },
      });
    });
  }
  await runAll(t);

  const sent = emailsSent(env.log);
  expect(sent).toHaveLength(6);
  const everything = sent.map((email) => `${email.subject}\n${email.text}`).join("\n");
  expect(everything).toContain("Tisdag 2 februari 2027 18:00–19:15");
  expect(everything).toMatch(/Tuesday,? 2 February 2027 18:00–19:15/);
  expect(everything).not.toMatch(/\b1 veckor|\b1 weeks|\b1 vecka\b|Tisdagar|Tuesdays/);
});

test("marking paid issues receipts numbered without gaps, once each", async () => {
  await using env = await setup();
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
  await runAll(t);
  const idOf = async (reference: string) => (await bookingRow(t, reference))._id;
  expect(await receiptCounters(t)).toEqual([]);

  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: await idOf(anna.reference),
      method: "bankgiro",
      paidOn: "2027-01-11",
      receiptSequence: null,
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "2027-001" });

  // A cancelled booking can't be paid, and a bad date is refused: neither takes a number.
  await admin.mutation(api.bookings.cancel, { bookingId: await idOf(bea.reference) });
  expect(
    await errorData(
      admin.mutation(api.bookings.markPaid, {
        bookingId: await idOf(bea.reference),
        method: "bankgiro",
        paidOn: "2027-01-11",
        receiptSequence: null,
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
          receiptSequence: null,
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
      receiptSequence: null,
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "2027-002" });

  // Marking Anna paid again, even with other details, changes nothing.
  const before = await bookingRow(t, anna.reference);
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: before._id,
      method: "other",
      paidOn: "2027-01-12",
      receiptSequence: null,
    }),
  ).toEqual({ alreadyPaid: true, receiptNumber: "2027-001" });
  expect(await bookingRow(t, anna.reference)).toEqual(before);

  // Money that arrived last year belongs to last year's series.
  expect(
    await admin.mutation(api.bookings.markPaid, {
      bookingId: await idOf(disa.reference),
      method: "other",
      paidOn: "2026-12-30",
      receiptSequence: null,
    }),
  ).toEqual({ alreadyPaid: false, receiptNumber: "2026-001" });
  expect(await receiptCounters(t)).toEqual([
    [2027, 3],
    [2026, 2],
  ]);

  expect(before.state).toMatchObject({
    kind: "paid",
    receipt: {
      amountSek: 1650,
      bookingReference: anna.reference,
      buyerName: "Anna Andersson",
      item: { sessionCount: 12, sessionsPerWeek: 2, weeks: 6 },
      number: "2027-001",
      payment: { method: "bankgiro", paidOn: "2027-01-11" },
      seller: { name: DEMO_SELLER.name },
      vat: { ratePercent: 6, registered: true, vatSek: 93.4 },
    },
  });
  // The seller's number is sealed on the stored receipt too.
  expect(JSON.stringify(await bookingRows(t))).not.toContain("900102-9819");
  expect(
    before.state.kind === "paid" && before.state.receipt.seller.organisationNumberEncrypted,
  ).toMatch(/^v1\./);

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
    ["Anna Andersson", "paid", "2027-001", "2027-01-11", "bankgiro"],
    ["Bea Berg", "cancelled", null, null, null],
    ["Cia Ceder", "paid", "2027-002", "2027-01-12", "swish"],
    ["Disa Dal", "paid", "2026-001", "2026-12-30", "other"],
  ]);
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 0, courseId, free: 0, paid: 3, sessions: NO_LIMIT_DAYS },
  ]);
});

test("an admin may type the receipt number, once per number, and the series carries on after it", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] });
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  await runAll(t);
  const pay = async (reference: string, receiptSequence: number | null) =>
    await admin.mutation(api.bookings.markPaid, {
      bookingId: (await bookingRow(t, reference))._id,
      method: "swish",
      paidOn: "2027-01-11",
      receiptSequence,
    });
  expect(await admin.query(api.bookings.receiptCounters, {})).toEqual([]);

  // Sofie has written 73 receipts by hand this year: she types 74 the first time.
  expect(await pay(anna.reference, 74)).toEqual({ alreadyPaid: false, receiptNumber: "2027-074" });
  expect(await admin.query(api.bookings.receiptCounters, {})).toEqual([{ next: 75, year: 2027 }]);

  // A number a receipt already has is refused, and takes nothing; so is one that isn't a number.
  expect(await errorData(pay(bea.reference, 74))).toEqual({ code: "RECEIPT_NUMBER_TAKEN" });
  for (const receiptSequence of [0, 1.5, 100_000]) {
    expect(await errorData(pay(bea.reference, receiptSequence))).toEqual({
      code: "RECEIPT_NUMBER_INVALID",
    });
  }
  expect((await bookingRow(t, bea.reference)).state.kind).toBe("reserved");
  // Every way a receipt is issued checks it, not only `markPaid`.
  expect(
    await errorData(
      t.mutation(internal.bookings.issueBookingReceipt, {
        bookingId: (await bookingRow(t, bea.reference))._id,
        issuedAt: Date.now(),
        payment: { method: "swish", paidOn: "2027-01-11" },
        receiptSequence: 74,
      }),
    ),
  ).toEqual({ code: "RECEIPT_NUMBER_TAKEN" });

  // A free number below the series' next is fine, and leaves the next where it was.
  expect(await pay(bea.reference, 12)).toEqual({ alreadyPaid: false, receiptNumber: "2027-012" });
  expect(await pay(cia.reference, null)).toEqual({ alreadyPaid: false, receiptNumber: "2027-075" });
  expect(await admin.query(api.bookings.receiptCounters, {})).toEqual([{ next: 76, year: 2027 }]);

  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  expect(await visitor.query(api.bookings.receiptCounters, {})).toBeNull();
});

test("each receipt is emailed once, with the seller's number readable and no address", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, organisationNumber: "18900102-9819" },
  });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue", "thu"] });
  await runAll(t);
  env.log.mockClear();
  const bookingId = (await bookingRow(t, anna.reference))._id;

  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
    receiptSequence: null,
  });
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
    receiptSequence: null,
  });
  await runAll(t);

  const sent = emailsSent(env.log);
  expect(sent.map((email) => email.to)).toEqual(["anna.andersson@example.com"]);
  for (const expected of [
    "2027-001",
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
  expect((await bookingRow(t, anna.reference)).emails.receiptSentAt).not.toBeNull();
});

test("a receipt keeps what it said when the course and the seller change afterwards", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { ratePercent: 6, registered: true } },
  });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
    receiptSequence: null,
  });
  const issued = (await bookingRow(t, anna.reference)).state;

  await admin.mutation(api.courses.update, {
    id: courseId,
    patch: { title: { en: "Renamed", sv: "Omdöpt" }, weeks: 8 },
  });
  await admin.mutation(api.settings.saveSeller, {
    seller: {
      ...DEMO_SELLER,
      name: "Ett annat namn",
      organisationNumber: "18900102-9819",
      vat: { registered: false },
    },
  });

  expect((await bookingRow(t, anna.reference)).state).toEqual(issued);
  // Its VAT too, so the email (written from that copy) still has the VAT and her VAT number.
  await runAll(t);
  const receipt = emailsSent(env.log).find((email) => email.subject.includes("2027-001"));
  expect(receipt?.text).toContain("Momsreg.nr: SE000000000001");
  expect(receipt?.text).toContain("varav moms (6%)");
});

test("the confirmation and the notification say whether the price includes VAT, as the seller details say", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const bookAndRead = async (name: string) => {
    env.log.mockClear();
    await book(t, { courseId, name, sessionIds: ["tue", "thu"] });
    await runAll(t);
    return emailsSent(env.log).map((email) => email.text);
  };

  // No seller details yet: nothing said about VAT.
  for (const text of await bookAndRead("Anna Andersson")) {
    expect(text).not.toContain("moms");
  }
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { ratePercent: 6, registered: true } },
  });
  const [registered, registeredNotice] = await bookAndRead("Bea Berg");
  expect(registered).toContain("Pris: 1 650 kr\n      Inkl. 6% moms");
  expect(registeredNotice).toContain("Belopp: 1 650 kr\n        Inkl. 6% moms");
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, vat: { registered: false } },
  });
  const [unregistered] = await bookAndRead("Cia Carlsson");
  expect(unregistered).toContain("Pris: 1 650 kr\n      Ingen moms tillkommer");
});

test("no receipt is issued until the seller details are saved", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  const pay = () =>
    admin.mutation(api.bookings.markPaid, {
      bookingId,
      method: "bankgiro",
      paidOn: "2027-01-11",
      receiptSequence: null,
    });

  expect(await errorData(pay())).toEqual({ code: "SELLER_MISSING" });
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("reserved");
  expect(await receiptCounters(t)).toEqual([]);

  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  expect(await pay()).toEqual({ alreadyPaid: false, receiptNumber: "2027-001" });
});

test("letting a booking in for free keeps its place without a receipt, and emails that it's free", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: mamma({ spotsPerSession: 2 }),
  });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const bea = await book(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  await runAll(t);
  env.log.mockClear();
  const annaId = (await bookingRow(t, anna.reference))._id;
  const beaId = (await bookingRow(t, bea.reference))._id;
  const letIn = (bookingId: typeof annaId) => admin.mutation(api.bookings.letInFree, { bookingId });

  // No seller details saved: nothing is sold, so none are needed.
  expect(await letIn(annaId)).toEqual({ already: null });
  const row = await bookingRow(t, anna.reference);
  expect(row.state).toEqual({ at: expect.any(Number), byName: "User", kind: "free" });
  expect(row.amountSek).toBe(1650);
  // No receipt and no number taken.
  expect(await receiptCounters(t)).toEqual([]);
  // Its place stays taken, as a paid one's does.
  expect(await spotsLeft(t)).toEqual({ thu: 1, tue: 0 });
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    {
      booked: 1,
      courseId,
      free: 1,
      paid: 0,
      sessions: [
        { id: "tue", spotsLeft: 0 },
        { id: "thu", spotsLeft: 1 },
      ],
    },
  ]);
  expect(await admin.query(api.bookings.byReference, { reference: anna.reference })).toMatchObject({
    letInFree: { at: expect.any(Number), byName: "User" },
    paidOn: null,
    paymentMethod: null,
    receiptNumber: null,
    status: "free",
  });
  expect(
    (await admin.query(api.bookings.listAll, {}))?.find((booking) => booking.id === annaId),
  ).toMatchObject({ receiptNumber: null, status: "free" });
  expect(await t.query(api.bookings.byToken, { token: anna.accessToken })).toMatchObject({
    paidOn: null,
    payment: null,
    receiptNumber: null,
    status: "free",
  });

  await runAll(t);
  expect(await deliveries(t)).toContainEqual(
    expect.objectContaining({
      kind: "free",
      status: "delivered",
      to: "anna.andersson@example.com",
    }),
  );
  const sent = emailsSent(env.log);
  expect(sent.map((email) => email.to)).toEqual(["anna.andersson@example.com"]);
  expect(sent[0]?.subject).toContain("Du är med, jag bjuder: Mammaträning vår");
  for (const expected of ["Hej Anna!", "inget kvitto", "Tisdagar 10:00–11:00", anna.reference]) {
    expect(sent[0]?.text).toContain(expected);
  }
  for (const absent of ["Kvittonummer", "1 650", "kr"]) {
    expect(sent[0]?.text).not.toContain(absent);
  }

  // Final: asked again it answers so, and it can't be paid or cancelled.
  expect(await letIn(annaId)).toEqual({ already: "free" });
  expect(
    await errorData(
      admin.mutation(api.bookings.markPaid, {
        bookingId: annaId,
        method: "swish",
        paidOn: "2027-01-12",
        receiptSequence: null,
      }),
    ),
  ).toEqual({ code: "BOOKING_FREE" });
  expect(await errorData(admin.mutation(api.bookings.cancel, { bookingId: annaId }))).toEqual({
    code: "BOOKING_FREE",
  });
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("free");

  // A paid booking answers that it was paid; a cancelled one is refused.
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  await admin.mutation(api.bookings.markPaid, {
    bookingId: beaId,
    method: "bankgiro",
    paidOn: "2027-01-12",
    receiptSequence: null,
  });
  expect(await letIn(beaId)).toEqual({ already: "paid" });
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  const ciaId = (await bookingRow(t, cia.reference))._id;
  await admin.mutation(api.bookings.cancel, { bookingId: ciaId });
  expect(await errorData(letIn(ciaId))).toEqual({ code: "BOOKING_CANCELLED" });
  await t.run(async (ctx) => {
    await ctx.db.delete("bookings", ciaId);
  });
  expect(await errorData(letIn(ciaId))).toEqual({ code: "BOOKING_NOT_FOUND" });

  const visitor = await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  await expect(t.mutation(api.bookings.letInFree, { bookingId: beaId })).rejects.toThrow(
    "Not authenticated",
  );
  await expect(visitor.mutation(api.bookings.letInFree, { bookingId: beaId })).rejects.toThrow(
    "Not authorized",
  );
});

test("a paid booking can't be cancelled, and cancelling twice changes nothing", async () => {
  await using env = await setup();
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
    receiptSequence: null,
  });

  expect(await errorData(admin.mutation(api.bookings.cancel, { bookingId: annaId }))).toEqual({
    code: "BOOKING_PAID",
  });
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("paid");

  await runAll(t);
  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  const cancelled = await bookingRow(t, bea.reference);
  await tick(t, 1000);
  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  expect(await bookingRow(t, bea.reference)).toEqual(cancelled);
  expect(cancelled.state.kind).toBe("cancelled");
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 0, courseId, free: 0, paid: 1, sessions: NO_LIMIT_DAYS },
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
        receiptSequence: null,
      }),
    ),
  ).toEqual({ code: "BOOKING_NOT_FOUND" });
});

test("only admins read bookings, mark them paid or cancel them", async () => {
  await using env = await setup();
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
    receiptSequence: null,
  };

  for (const caller of [t, visitor]) {
    expect(await caller.query(api.bookings.listForCourse, { courseId })).toBeNull();
    expect(await caller.query(api.bookings.byReference, { reference: anna.reference })).toBeNull();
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
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("reserved");
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { booked: 1, courseId, free: 0, paid: 0, sessions: NO_LIMIT_DAYS },
  ]);
});
