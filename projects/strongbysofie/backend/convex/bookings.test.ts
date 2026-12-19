import { advanceTime } from "@convex-dev/state-machines/test";
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { makeFunctionReference } from "convex/server";
import type { FunctionArgs } from "convex/server";
import { expect, test, vi } from "vitest";
import type { BookingRejection } from "../src/bookingRules";
import { DEMO_BOOKINGS, DEMO_SELLER } from "../src/demoData";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { BookingAdminError } from "./bookings";
import schema from "./schema";
import { makeResource } from "./test.resource";
import {
  bookedOf,
  keepAppIdsApart,
  modules,
  registerComponents,
  payBooking,
  rejectionOf,
  saveDemoSeller,
  signedInUser,
} from "./test.setup";

// From Skatteverket's published test numbers; nobody's.
const PERSONAL_NUMBER = "189001019802";
const STREET = "Hemliga gatan 7";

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
  // Sofie's Swish number: no booking is made without one (`PAYMENT_NOT_SET_UP`).
  await saveDemoSeller(t);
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

/** Skatteverket's test numbers (`DEMO_BOOKINGS`'), so people have numbers of their own. */
const OTHER_PERSONAL_NUMBERS = DEMO_BOOKINGS.map((booking) => booking.personalNumber);

/**
 * `name` is "First Last": the first word is the first name, the rest the
 * last name. Anna Andersson has {@link PERSONAL_NUMBER}; everyone else a
 * test number of their own, picked by their name (the rate limit counts
 * bookings per person).
 */
function participant(name: string): StartArgs["participant"] {
  const [firstName = "", ...rest] = name.split(" ");
  const pick = [...name].reduce((sum, char) => sum + (char.codePointAt(0) ?? 0), 0);
  return {
    address: { city: "Malmö", postalCode: "21134", street: STREET },
    contact: { email: `${name.toLowerCase().replaceAll(" ", ".")}@example.com`, kind: "email" },
    firstName,
    lastName: rest.join(" "),
    personalNumber:
      name === "Anna Andersson"
        ? "18900101-9802"
        : (OTHER_PERSONAL_NUMBERS[pick % OTHER_PERSONAL_NUMBERS.length] ?? "18900101-9802"),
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

/** Books `name` onto `sessionIds` of the course, has Swish report it paid, and runs its confirmation's first attempt. */
async function book(t: TestConvex, opts: Attempt) {
  const booked = await bookedOf(tryToBook(t, opts));
  await payBooking(t, booked.reference);
  await advanceTime(t, 1);
  return booked;
}

/**
 * Turns a booking just made into one from before Swish payments: the
 * legacy `reserved`, its notice `pending`, as `start` left a booking then
 * (Swish's scheduled request finds nothing to do for it).
 */
async function makeLegacy(t: TestConvex, reference: string) {
  const row = await bookingRow(t, reference);
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      adminNoticeState: { kind: "pending", notifyBy: Date.now() + 15 * 60_000 },
      state: { kind: "reserved", since: row.createdAt },
    });
  });
  return row._id;
}

/** Books `name` as a booking from before Swish payments: invoiced by hand (`makeLegacy`). */
async function bookLegacy(t: TestConvex, opts: Attempt) {
  const booked = await bookedOf(tryToBook(t, opts));
  await makeLegacy(t, booked.reference);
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

test("a booking is priced from the course and answered once, without personnummer or address", async () => {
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
          contact: { email: " Anna@Example.com ", kind: "email" },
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
    participant: {
      contact: { email: "anna@example.com", kind: "email" },
      name: "Anna Maria Andersson",
    },
    reference: expect.stringMatching(/^[A-HJ-NP-Z2-9]{6}$/),
    sessions: mamma().sessions,
    sessionsPerWeek: 2,
    status: "paying",
  });
  // Stored in its parts, single-spaced, and in full for everything that shows a name.
  expect((await bookingRow(t, confirmation.reference)).participant).toMatchObject({
    name: "Anna Maria Andersson",
    nameParts: { firstName: "Anna Maria", kind: "firstAndLast", lastName: "Andersson" },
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
    "address",
    "contact",
    "name",
    "nameParts",
    "personalNumberEncrypted",
  ]);

  // Without an email: booked all the same, and keyed by the person for the rate limit.
  const none = await bookedOf(
    t.mutation(
      api.bookings.start,
      startArgs(courseId, {
        participant: { ...participant("Bea Berg"), contact: { kind: "none" } },
      }),
    ),
  );
  expect(none.participant).toEqual({ contact: { kind: "none" }, name: "Bea Berg" });
  expect((await bookingRow(t, none.reference)).participant.contact).toEqual({ kind: "none" });
});

test("a booking made when the form asked for one full name lists without its parts", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const row = await bookingRow(t, booked.reference);
  // The legacy shape (`upgradeBookings` writes it): one full name, never split by guessing.
  await t.run(async (ctx) => {
    await ctx.db.patch("bookings", row._id, {
      participant: { ...row.participant, nameParts: { kind: "fullOnly" } },
    });
  });

  const [listed] = (await admin.query(api.bookings.listForCourse, { courseId })) ?? [];
  expect(listed?.participant).toMatchObject({
    firstName: null,
    lastName: null,
    name: "Anna Andersson",
  });
  const [summary] = (await admin.query(api.bookings.listAll, {})) ?? [];
  expect(summary?.participant).toEqual({
    contact: { email: "anna.andersson@example.com", kind: "email" },
    firstName: null,
    lastName: null,
    name: "Anna Andersson",
  });
});

test("the personnummer is stored sealed, and only an admin gets it back", async () => {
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
    locale: "sv",
    paidOn: "2027-01-12",
    participant: {
      address: { city: "Malmö", postalCode: "211 34", street: STREET },
      contact: { email: "anna.andersson@example.com", kind: "email" },
      firstName: "Anna",
      lastName: "Andersson",
      name: "Anna Andersson",
      personalNumber: PERSONAL_NUMBER,
    },
    paymentMethod: "swish",
    receiptNumber: "SBS-2027-0001",
    reference: first.reference,
    sessionIds: ["tue"],
    sessionsPerWeek: 1,
    status: "paid",
    updatedAt: pinnedAt("2027-01-12T09:30:00.000Z"),
  });
  expect(await admin.query(api.bookings.listForCourse, { courseId: "not-an-id" })).toEqual([]);
});

test("a booking's token opens its own page, live, with nothing sensitive in it", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  const bea = await bookedOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] }));

  // 128 bits as base64url; only its hash and a sealed copy are stored.
  expect(anna.accessToken).toMatch(/^[A-Za-z0-9_-]{22}$/);
  expect(anna.accessToken).not.toBe(bea.accessToken);
  const row = await bookingRow(t, anna.reference);
  expect(row.accessTokenHash).toMatch(/^[0-9a-f]{64}$/);
  expect(row.accessTokenEncrypted).toMatch(/^v1\./);
  expect(JSON.stringify(await bookingRows(t))).not.toContain(anna.accessToken);

  // No sign-in: the token is the key. Until Swish has the request, the page says it is starting.
  const page = await t.query(api.bookings.byToken, { token: anna.accessToken });
  const { accessToken: _token, participant: _participant, status: _status, ...booked } = anna;
  expect(page).toEqual({
    ...booked,
    canGiveEmail: false,
    // No confirmation is sent before it is paid.
    participant: {
      contact: { confirmation: "unknown", email: "anna.andersson@example.com", kind: "email" },
      name: "Anna Andersson",
    },
    state: { kind: "startingPayment" },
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
    `${anna.accessToken.slice(0, 21)}${anna.accessToken.endsWith("A") ? "B" : "A"}`,
    anna.reference,
    "",
    "x".repeat(500),
  ]) {
    expect(await t.query(api.bookings.byToken, { token })).toBeNull();
  }

  // Paid with Swish, and cancelled by Sofie: the pages say so, live.
  await payBooking(t, anna.reference);
  expect((await t.query(api.bookings.byToken, { token: anna.accessToken }))?.state).toEqual({
    kind: "paid",
    paidOn: "2027-01-12",
    receiptNumber: "SBS-2027-0001",
  });
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, bea.reference))._id,
  });
  expect((await t.query(api.bookings.byToken, { token: bea.accessToken }))?.state).toEqual({
    kind: "cancelled",
  });
});

test("no booking is made until Sofie has saved her Swish number", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  // Settings saved before Swish payments: kept as they were, and no number to pay.
  await t.run(async (ctx) => {
    const settings = await ctx.db.query("settings").first();
    if (settings) {
      await ctx.db.patch("settings", settings._id, {
        payment: { bankgiro: "5050-1055", kind: "legacyInvoice", swish: null, termsDays: 10 },
      });
    }
  });
  expect((await rejectionOf(t.mutation(api.bookings.start, startArgs(courseId)))).problems).toEqual(
    ["PAYMENT_NOT_SET_UP"],
  );
  expect(await bookingRows(t)).toEqual([]);
  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
});

test("the confirmation, and a legacy booking's receipt email, link to the booking's page; the admins' email doesn't", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  await runAll(t);
  const bea = await bookedOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["thu"] }));
  const beaId = await makeLegacy(t, bea.reference);
  env.log.mockClear();
  await admin.mutation(api.bookings.markPaid, {
    bookingId: beaId,
    method: "bankgiro",
    paidOn: "2027-01-12",
  });
  await runAll(t);
  const [receipt] = emailsSent(env.log);
  expect(receipt?.text).toContain(`/booking/${bea.accessToken}`);
  expect(receipt?.text).toContain("Betalsätt: Bankgiro");

  env.log.mockClear();
  const cia = await book(t, { courseId, name: "Cia Ceder", sessionIds: ["tue"] });
  await runAll(t);
  const confirmation = emailsSent(env.log).find((email) => email.to !== "sofie@example.com");
  const notification = emailsSent(env.log).find((email) => email.to === "sofie@example.com");
  expect(confirmation?.text).toContain(`/booking/${cia.accessToken}`);
  // Paid with Swish: the confirmation carries the receipt, and says nothing of paying.
  expect(confirmation?.text).toContain("Kvittonummer: SBS-2027-0003");
  expect(confirmation?.text).toContain("Betalsätt: Swish");
  expect(confirmation?.text).not.toMatch(/bankgiro|Fakturan/i);
  // Sofie's notification is about the booking, not a key to it.
  expect(notification?.text).not.toContain(cia.accessToken);
  expect(anna.reference).not.toBe(cia.reference);
});

test("the confirmation and the receipt link exactly the days booked to a calendar, and only while the course is on the site", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await book(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] });
  await runAll(t);
  const legacy = async (name: string, sessionIds: Array<string>) => {
    const booked = await bookedOf(tryToBook(t, { courseId, name, sessionIds }));
    return await makeLegacy(t, booked.reference);
  };
  const bea = await legacy("Bea Berg", ["tue", "thu"]);
  const cia = await legacy("Cia Ceder", ["tue"]);
  // By id, not slug: an email is kept, and the id outlives a rename.
  const calendar = `http://localhost:3004/calendar/${courseId}`;

  const paid = async (bookingId: Id<"bookings">) => {
    env.log.mockClear();
    await admin.mutation(api.bookings.markPaid, {
      bookingId,
      method: "swish",
      paidOn: "2027-01-12",
    });
    await runAll(t);
    return emailsSent(env.log)[0]?.text ?? "";
  };

  const annaConfirmation = emailsSent(env.log).find(
    (email) => email.to === "anna.andersson@example.com",
  );
  expect(annaConfirmation?.text).toContain(
    `Öppna i kalendern: ${calendar}.ics?sessions=thu&lang=sv`,
  );
  expect(annaConfirmation?.text).not.toContain("/google/");
  expect(anna.sessionsPerWeek).toBe(1);

  // Back to a draft, the course has no calendar to link to.
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "draft" } });
  expect(await paid(bea)).not.toContain("/calendar/");
  // Nor once it is deleted.
  await admin.mutation(api.courses.update, { id: courseId, patch: { status: "open" } });
  await admin.mutation(api.courses.remove, { id: courseId });
  const ciaReceipt = await paid(cia);
  expect(ciaReceipt).toContain("Tack");
  expect(ciaReceipt).not.toContain("/calendar/");
});

test("a receipt whose booked days the course no longer has links no calendar", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(
    tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["thu"] }),
  );
  const bookingId = await makeLegacy(t, anna.reference);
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

  // Paid: the confirmation can't be written, which settles it, so the admins hear of it at once.
  await payBooking(t, anna.reference);
  await runAll(t);
  expect(emailsSent(env.log).map((email) => email.to)).toEqual(["sofie@example.com"]);
  expect(emailsSent(env.log)[0]?.text).toContain("Bekräftelsen kom inte fram till");
});

test("admins list every booking across courses, newest first, without personnummer or address", async () => {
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
  // Thursday ticked first: the days come back in the order chosen. Not paid yet.
  const bea = await bookedOf(
    tryToBook(t, { courseId: tjejId, name: "Bea Berg", sessionIds: ["thu", "tue"] }),
  );
  await tick(t, 60_000);
  await book(t, { courseId: orphanId, name: "Cia Ceder", sessionIds: ["tue"] });
  const annaId = (await bookingRow(t, anna.reference))._id;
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
        contact: { email: "bea.berg@example.com", kind: "email" },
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
      status: "paying",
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
  await using env = await setup();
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
  await using env = await setup();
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, {
    course: mamma({ spotsPerSession: 2 }),
  });
  expect(await spotsLeft(t)).toEqual({ thu: 2, tue: 2 });

  // One paying (its places held while it is paid), one paid.
  const anna = await bookedOf(
    tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] }),
  );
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
  await admin.mutation(api.bookings.cancel, {
    bookingId: (await bookingRow(t, anna.reference))._id,
  });
  expect(await spotsLeft(t)).toEqual({ thu: 0, tue: 1 });
  // The admin's counts say the same, per day, beside who has paid and who is paying.
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    {
      courseId,
      paid: 2,
      sessions: [
        { id: "tue", spotsLeft: 1 },
        { id: "thu", spotsLeft: 0 },
      ],
      unpaid: 0,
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
      courseId: draftId,
      paid: 0,
      sessions: [
        { id: "tue", spotsLeft: 8 },
        { id: "thu", spotsLeft: 8 },
      ],
      unpaid: 0,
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

test("start refuses a bad personnummer and address, with every reason, and stores nothing", async () => {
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
      t.mutation(
        api.bookings.start,
        startArgs(courseId, { participant: { ...base, personalNumber: "20270113-0003" } }),
      ),
    ),
  ).toMatchObject({ problems: ["PERSONAL_NUMBER_INVALID"] });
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

test("one person, and one email address, get three bookings per ten minutes", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  for (let attempt = 0; attempt < 3; attempt++) {
    await bookedOf(tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] }));
  }
  const refused: BookingRejection = {
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["TOO_MANY_ATTEMPTS"],
  };
  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] })),
  ).toEqual(refused);
  const anna = participant("Anna Andersson");
  // The same person without an email, or with another: counted by her personnummer.
  for (const contact of [
    { kind: "none" },
    { email: "anna.other@example.com", kind: "email" },
  ] as const) {
    expect(
      await rejectionOf(
        t.mutation(api.bookings.start, startArgs(courseId, { participant: { ...anna, contact } })),
      ),
    ).toEqual(refused);
  }
  // Someone else on Anna's address: counted by the address too.
  expect(
    await rejectionOf(
      t.mutation(
        api.bookings.start,
        startArgs(courseId, {
          participant: { ...participant("Bea Berg"), contact: anna.contact },
        }),
      ),
    ),
  ).toEqual(refused);
  await bookedOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] }));

  await tick(t, 10 * 60_000 + 1);
  await bookedOf(tryToBook(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] }));
  expect(await bookingRows(t)).toHaveLength(5);
  // Nothing in the limiter's own table says who: the person is a keyed hash of the personnummer.
  expect(
    JSON.stringify(await t.run(async (ctx) => await ctx.db.query("bookings").collect())),
  ).not.toContain(PERSONAL_NUMBER);
});

test("the whole site takes thirty bookings a minute, then asks people to wait", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  for (let index = 0; index < 30; index++) {
    await bookedOf(tryToBook(t, { courseId, name: `Deltagare ${index}`, sessionIds: ["tue"] }));
  }

  expect(
    await rejectionOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] })),
  ).toEqual({
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["BUSY"],
  });
  await tick(t, 60_001);
  await bookedOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] }));
  expect(await bookingRows(t)).toHaveLength(31);
});

test("an attempt recorded for a booking that is gone changes no booking", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await payBooking(t, anna.reference);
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

test("a booking sends one confirmation and tells the admins, with no personnummer or address", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  await t.mutation(internal.seed.seedDemoAdmin, {});
  await signedInUser(t, { email: "visitor@example.com", isAdmin: false });
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });

  const booked = await bookedOf(t.mutation(api.bookings.start, startArgs(courseId)));
  await tick(t, 1000);
  // Nothing goes to anyone until Swish reports it paid: the fake Swish does, three seconds on.
  expect(emailsSent(env.log)).toEqual([]);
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
  // Paid with Swish: the confirmation carries the receipt.
  expect(confirmation?.text).toContain("Kvittonummer: SBS-2027-0001");
  expect(confirmation?.text).not.toContain("Fakturan");
  const everything = JSON.stringify(sent);
  expect(everything).not.toContain(PERSONAL_NUMBER);
  expect(everything).not.toContain("9802");
  expect(everything).not.toContain(STREET);
  expect(everything).not.toContain("211 34");
  expect(everything).not.toContain("v1.");

  // Each is delivered, as the fake sender's webhook events say: nothing reached Resend.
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
  await payBooking(t, booked.reference);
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
  expect(await deliveries(t)).toContainEqual(
    expect.objectContaining({ kind: "confirmation", status: "delivered" }),
  );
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
  await payBooking(t, booked.reference);
  await runAll(t);

  // One error-level log line, which reaches Sentry Logs; nothing throws.
  expect(failures.mock.calls.map(([message]) => message)).toEqual(["booking.email_not_sent"]);
  // The admins are told about the booking all the same: it failing settles it.
  expect(emailsSent(env.log).map((email) => email.to)).toEqual([
    "anna.andersson@example.com",
    "sofie@example.com",
  ]);
  // The booking stays paid.
  expect((await bookingRow(t, booked.reference)).state.kind).toBe("paid");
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

  const booked = await bookedOf(
    t.mutation(api.bookings.start, startArgs(courseId, { locale: "en", sessionIds: ["tue"] })),
  );
  await payBooking(t, booked.reference);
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

  for (const locale of ["sv", "en"] as const) {
    const booked = await bookedOf(
      t.mutation(api.bookings.start, startArgs(courseId, { locale, sessionIds: ["tue"] })),
    );
    expect(booked).toMatchObject({ amountSek: 150, course: { weeks: 1 }, sessionsPerWeek: 1 });
    const row = await bookingRow(t, booked.reference);
    // Paid: its confirmation, with the receipt, and the admins' notification.
    await payBooking(t, booked.reference);
    await runAll(t);
    // One place: free it for the next language (round the machine, keeping the emails sent).
    await t.run(async (ctx) => {
      await ctx.db.patch("bookings", row._id, {
        state: { at: Date.now(), kind: "cancelled" },
      });
    });
  }
  await runAll(t);

  const sent = emailsSent(env.log);
  expect(sent).toHaveLength(4);
  const everything = sent.map((email) => `${email.subject}\n${email.text}`).join("\n");
  expect(everything).toContain("Tisdag 2 februari 2027 18:00–19:15");
  expect(everything).toMatch(/Tuesday,? 2 February 2027 18:00–19:15/);
  expect(everything).not.toMatch(/\b1 veckor|\b1 weeks|\b1 vecka\b|Tisdagar|Tuesdays/);
});

test("legacy: marking invoiced bookings paid issues receipts numbered without gaps, once each, in the series Swish payments use", async () => {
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
  const disa = await bookLegacy(t, { courseId, name: "Disa Dal", sessionIds: ["thu"] });
  await tick(t, 1000);
  const cia = await bookLegacy(t, { courseId, name: "Cia Ceder", sessionIds: ["thu"] });
  await tick(t, 1000);
  const bea = await bookLegacy(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] });
  await tick(t, 1000);
  const anna = await bookLegacy(t, {
    courseId,
    name: "Anna Andersson",
    sessionIds: ["tue", "thu"],
  });
  await runAll(t);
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

  expect(before.state).toMatchObject({
    kind: "paid",
    receipt: {
      amountSek: 1650,
      bookingReference: anna.reference,
      buyerName: "Anna Andersson",
      item: { sessionCount: 12, sessionsPerWeek: 2, weeks: 6 },
      number: "SBS-2027-0001",
      payment: { method: "legacyManual", paidOn: "2027-01-11", via: "bankgiro" },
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
    ["Anna Andersson", "paid", "SBS-2027-0001", "2027-01-11", "bankgiro"],
    ["Bea Berg", "cancelled", null, null, null],
    ["Cia Ceder", "paid", "SBS-2027-0002", "2027-01-12", "swish"],
    ["Disa Dal", "paid", "SBS-2026-0001", "2026-12-30", "other"],
  ]);
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { courseId, paid: 3, sessions: NO_LIMIT_DAYS, unpaid: 0 },
  ]);

  // A booking paid with Swish takes the next number of the same series.
  const eva = await book(t, { courseId, name: "Eva Ek", sessionIds: ["tue"] });
  expect((await bookingRow(t, eva.reference)).state).toMatchObject({
    receipt: { number: "SBS-2027-0003", payment: { method: "swish" } },
  });
});

test("each receipt is emailed once, with the seller's number readable and no personnummer", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, organisationNumber: "18900102-9819" },
  });
  const anna = await bookLegacy(t, {
    courseId,
    name: "Anna Andersson",
    sessionIds: ["tue", "thu"],
  });
  await runAll(t);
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
  await runAll(t);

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
  expect(await deliveries(t)).toContainEqual(
    expect.objectContaining({ kind: "receipt", status: "delivered" }),
  );
});

test("a receipt keeps what it said when the course and the seller change afterwards", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookLegacy(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  await admin.mutation(api.bookings.markPaid, {
    bookingId,
    method: "bankgiro",
    paidOn: "2027-01-11",
  });
  const issued = (await bookingRow(t, anna.reference)).state;

  await admin.mutation(api.courses.update, {
    id: courseId,
    patch: { title: { en: "Renamed", sv: "Omdöpt" }, weeks: 8 },
  });
  await admin.mutation(api.settings.saveSeller, {
    seller: { ...DEMO_SELLER, name: "Ett annat namn", organisationNumber: "18900102-9819" },
  });

  expect((await bookingRow(t, anna.reference)).state).toEqual(issued);
});

test("no receipt is issued until the seller details are saved", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookLegacy(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bookingId = (await bookingRow(t, anna.reference))._id;
  const pay = () =>
    admin.mutation(api.bookings.markPaid, { bookingId, method: "bankgiro", paidOn: "2027-01-11" });
  // A backend whose invoiced bookings came before any seller details were saved.
  await t.run(async (ctx) => {
    for (const row of await ctx.db.query("settings").collect()) {
      await ctx.db.delete("settings", row._id);
    }
  });

  expect(await errorData(pay())).toEqual({ code: "SELLER_MISSING" });
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("reserved");
  expect(await receiptCounters(t)).toEqual([]);

  await admin.mutation(api.settings.saveSeller, { seller: DEMO_SELLER });
  expect(await pay()).toEqual({ alreadyPaid: false, receiptNumber: "SBS-2027-0001" });
});

test("a paid booking can't be cancelled, and cancelling twice changes nothing", async () => {
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookLegacy(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
  const bea = await bookedOf(tryToBook(t, { courseId, name: "Bea Berg", sessionIds: ["tue"] }));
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
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("paid");

  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  await runAll(t);
  const cancelled = await bookingRow(t, bea.reference);
  await tick(t, 1000);
  await admin.mutation(api.bookings.cancel, { bookingId: beaId });
  expect(await bookingRow(t, bea.reference)).toEqual(cancelled);
  expect(cancelled.state.kind).toBe("cancelled");
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { courseId, paid: 1, sessions: NO_LIMIT_DAYS, unpaid: 0 },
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
  await using env = await setup();
  const t = env.t;
  const admin = await sofie(t);
  const courseId = await admin.mutation(api.courses.create, { course: mamma() });
  const anna = await bookLegacy(t, { courseId, name: "Anna Andersson", sessionIds: ["tue"] });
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
  expect((await bookingRow(t, anna.reference)).state.kind).toBe("reserved");
  expect(await admin.query(api.bookings.counts, {})).toEqual([
    { courseId, paid: 0, sessions: NO_LIMIT_DAYS, unpaid: 1 },
  ]);
});
