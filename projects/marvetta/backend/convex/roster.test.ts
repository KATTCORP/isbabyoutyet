import { currentTheme } from "../src/studioOptions";
import { describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { RefundChoice } from "../src/bookingRules";
import {
  bookingCustomer,
  coachWithStudio,
  errorCode,
  frozenClock,
  offeringInput,
  setClock,
  setupBackend,
} from "./test.setup";
import type { CoachStudio, TestBackend } from "./test.setup";

/** Monday 15 March 2027, 10:00 in Stockholm. */
const MONDAY = "2027-03-15T09:00:00.000Z";
const DAY = 86_400_000;
/** Eight Wednesdays from 17 March. */
const COURSE_DATES = [
  "2027-03-17",
  "2027-03-24",
  "2027-03-31",
  "2027-04-07",
  "2027-04-14",
  "2027-04-21",
  "2027-04-28",
  "2027-05-05",
];

type ClassAndCourse = CoachStudio & {
  classId: Id<"offerings">;
  courseId: Id<"offerings">;
  sessions: Array<Doc<"sessions">>;
};

async function studioWithClassAndCourse(t: TestBackend): Promise<ClassAndCourse> {
  const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
  const studioId = elin.studioId;
  const classId = await elin.coach.mutation(api.offerings.create, {
    kind: "class",
    offering: offeringInput({ capacity: 2, weekly: { startLocal: "18:30", weekday: 2 } }),
    studioId,
  });
  await elin.coach.mutation(api.offerings.publish, { offeringId: classId, studioId });
  const courseId = await elin.coach.mutation(api.offerings.create, {
    kind: "course",
    offering: offeringInput({ capacity: 1, priceOre: 160_000 }),
    studioId,
  });
  await elin.coach.mutation(api.offerings.addSessions, {
    offeringId: courseId,
    sessions: COURSE_DATES.map((localDate) => ({ localDate, location: null, startLocal: "10:00" })),
    studioId,
  });
  await elin.coach.mutation(api.offerings.publish, { offeringId: courseId, studioId });
  const sessions = (
    await elin.coach.query(api.offerings.get, { now: Date.now(), offeringId: classId, studioId })
  ).sessions;
  return { ...elin, classId, courseId, sessions };
}

async function paidBooking(
  t: TestBackend,
  opts: { coach: ClassAndCourse; email: string; index: number },
) {
  const booked = await t.mutation(api.booking.bookSession, {
    customer: bookingCustomer({ email: opts.email, name: opts.email.split("@")[0]! }),
    sessionId: opts.coach.sessions[opts.index]!._id,
  });
  await opts.coach.coach.mutation(api.roster.markOrderPaid, {
    orderId: booked.order._id,
    studioId: opts.coach.studioId,
  });
  return booked;
}

describe("attendance", () => {
  test("marks attended and no-show, and the client's last visit follows", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const booked = await paidBooking(t, { coach: studio, email: "sara@example.com", index: 0 });
    const bookingId = booked.sessions[0]!.bookingId;
    setClock("2027-03-16T19:30:00.000Z");

    await studio.coach.mutation(api.roster.setAttendance, {
      bookingId,
      status: "attended",
      studioId: studio.studioId,
    });
    let client = (
      await studio.coach.query(api.clients.list, {
        order: "newest",
        paginationOpts: { cursor: null, numItems: 5 },
        studioId: studio.studioId,
      })
    ).page[0]!;
    expect(client).toMatchObject({
      bookingCount: 1,
      lastVisitAt: studio.sessions[0]!.startsAt,
      lifetimeValueOre: 20_000,
    });

    await studio.coach.mutation(api.roster.setAttendance, {
      bookingId,
      status: "noShow",
      studioId: studio.studioId,
    });
    client = (
      await studio.coach.query(api.clients.get, {
        customerId: client._id,
        studioId: studio.studioId,
      })
    ).customer;
    expect(client.lastVisitAt).toBeNull();

    await studio.coach.mutation(api.roster.cancelBooking, {
      bookingId,
      refund: { kind: "none" },
      studioId: studio.studioId,
    });
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.setAttendance, {
          bookingId,
          status: "attended",
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
  });
});

describe("refunds", () => {
  test("cancelling a booking: full, partial or nothing back", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const cancel = (bookingId: Id<"bookings">, refund: RefundChoice) =>
      studio.coach.mutation(api.roster.cancelBooking, {
        bookingId,
        refund,
        studioId: studio.studioId,
      });
    const full = await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    const partial = await paidBooking(t, { coach: studio, email: "b@example.com", index: 0 });
    const none = await paidBooking(t, { coach: studio, email: "c@example.com", index: 1 });

    expect(await cancel(full.sessions[0]!.bookingId, { kind: "full" })).toStrictEqual({
      refundedOre: 20_000,
    });
    expect(
      await errorCode(
        cancel(partial.sessions[0]!.bookingId, { amountOre: 30_000, kind: "partial" }),
      ),
    ).toBe("REFUND_TOO_LARGE");
    expect(
      await cancel(partial.sessions[0]!.bookingId, { amountOre: 5000, kind: "partial" }),
    ).toStrictEqual({ refundedOre: 5000 });
    expect(await cancel(none.sessions[0]!.bookingId, { kind: "none" })).toStrictEqual({
      refundedOre: 0,
    });
    expect(await errorCode(cancel(none.sessions[0]!.bookingId, { kind: "none" }))).toBe(
      "NOT_BOOKABLE",
    );

    const orders = await t.run(async (ctx) => await ctx.db.query("orders").collect());
    expect(orders.map((order) => [order.status, order.refundedOre])).toStrictEqual([
      ["refunded", 20_000],
      ["partiallyRefunded", 5000],
      ["paid", 0],
    ]);
    const bookings = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
    expect(
      bookings.every(
        (booking) => booking.status === "cancelled" && booking.cancelledBy === "coach",
      ),
    ).toBe(true);
  });

  test("a course client who leaves: the rest of the order is cancelled with a partial refund", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const booked = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({}),
      offeringId: studio.courseId,
    });
    await studio.coach.mutation(api.roster.markOrderPaid, {
      orderId: booked.order._id,
      studioId: studio.studioId,
    });
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.markOrderPaid, {
          orderId: booked.order._id,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
    // Four of eight sessions later, the client moves away.
    setClock("2027-04-08T09:00:00.000Z");
    // The dialog reads what is left: four sessions of 20 000 öre each.
    const left = await studio.coach.query(api.roster.orderToCancel, {
      now: Date.now(),
      orderId: booked.order._id,
      studioId: studio.studioId,
    });
    expect(left.customer.name).toBe(bookingCustomer({}).name);
    expect(left.offering).toMatchObject({ _id: studio.courseId, kind: "course" });
    expect(left.order).toMatchObject({ refundedOre: 0, status: "paid", totalOre: 160_000 });
    expect(left.seatCount).toBe(8);
    expect(left.remaining.map((seat) => [seat.localDate, seat.priceOre])).toStrictEqual([
      ["2027-04-14", 20_000],
      ["2027-04-21", 20_000],
      ["2027-04-28", 20_000],
      ["2027-05-05", 20_000],
    ]);

    expect(
      await studio.coach.mutation(api.roster.cancelOrder, {
        orderId: booked.order._id,
        refund: { amountOre: 80_000, kind: "partial" },
        studioId: studio.studioId,
      }),
    ).toStrictEqual({ cancelledBookings: 4, refundedOre: 80_000 });
    const view = await t.query(api.booking.byToken, { now: Date.now(), token: booked.token });
    expect(view?.order).toMatchObject({ refundedOre: 80_000, status: "partiallyRefunded" });
    expect(view?.sessions.map((session) => session.bookingStatus)).toStrictEqual([
      "confirmed",
      "confirmed",
      "confirmed",
      "confirmed",
      "cancelled",
      "cancelled",
      "cancelled",
      "cancelled",
    ]);
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.cancelOrder, {
          orderId: booked.order._id,
          refund: { kind: "full" },
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
  });

  test("a whole course refunded in full", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const booked = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({}),
      offeringId: studio.courseId,
    });
    await studio.coach.mutation(api.roster.markOrderPaid, {
      orderId: booked.order._id,
      studioId: studio.studioId,
    });
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.cancelOrder, {
          orderId: booked.order._id,
          refund: { amountOre: 200_000, kind: "partial" },
          studioId: studio.studioId,
        }),
      ),
    ).toBe("REFUND_TOO_LARGE");
    expect(
      await studio.coach.mutation(api.roster.cancelOrder, {
        orderId: booked.order._id,
        refund: { kind: "full" },
        studioId: studio.studioId,
      }),
    ).toStrictEqual({ cancelledBookings: 8, refundedOre: 160_000 });
  });
});

describe("cancelling a session", () => {
  test("everyone is refunded their share, the queue closes, calendars get a new sequence", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const sessionId = studio.sessions[0]!._id;
    await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    const changedMind = await paidBooking(t, { coach: studio, email: "d@example.com", index: 0 });
    await t.mutation(api.booking.cancel, { token: changedMind.token });
    const unpaid = await t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "b@example.com" }),
      sessionId,
    });
    await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "c@example.com" }),
      offeringId: studio.classId,
      sessionId,
    });

    expect(
      await studio.coach.mutation(api.roster.cancelSession, {
        reason: " Elin är sjuk ",
        sessionId,
        studioId: studio.studioId,
      }),
    ).toStrictEqual({ cancelledBookings: 2, refundedOre: 20_000 });

    const roster = await studio.coach.query(api.schedule.session, {
      sessionId,
      studioId: studio.studioId,
    });
    expect(roster.session).toMatchObject({
      bookedCount: 0,
      cancelReason: "Elin är sjuk",
      icsSequence: 1,
      status: "cancelled",
      waitlistCount: 0,
    });
    expect(roster.waitlist.map((row) => row.entry.status)).toStrictEqual(["expired"]);
    const view = await t.query(api.booking.byToken, { now: clock.now, token: unpaid.token });
    expect(view).toMatchObject({
      order: { status: "cancelled" },
      sessions: [{ icsSequence: 1, sessionStatus: "cancelled" }],
    });
    expect(
      (await t.query(api.publicStudio.session, { now: clock.now, sessionId }))?.session,
    ).toMatchObject({
      availability: "cancelled",
      cancelReason: "Elin är sjuk",
    });

    expect(
      await errorCode(
        studio.coach.mutation(api.roster.cancelSession, {
          reason: "Again",
          sessionId,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.cancelSession, {
          reason: "x".repeat(501),
          sessionId: studio.sessions[1]!._id,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
  });

  test("a course session refunds each client one session's share", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const booked = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({}),
      offeringId: studio.courseId,
    });
    await studio.coach.mutation(api.roster.markOrderPaid, {
      orderId: booked.order._id,
      studioId: studio.studioId,
    });
    const result = await studio.coach.mutation(api.roster.cancelSession, {
      reason: "",
      sessionId: booked.sessions[2]!.sessionId,
      studioId: studio.studioId,
    });
    expect(result).toStrictEqual({ cancelledBookings: 1, refundedOre: 20_000 });
    expect(
      (await t.query(api.booking.byToken, { now: clock.now, token: booked.token }))?.order,
    ).toMatchObject({
      refundedOre: 20_000,
      status: "partiallyRefunded",
    });
  });
});

describe("waiting list promotion", () => {
  test("a freed seat goes to the next in line, paid at the studio", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const sessionId = studio.sessions[0]!._id;
    const first = await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    await paidBooking(t, { coach: studio, email: "b@example.com", index: 0 });
    const waiting = await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "c@example.com" }),
      offeringId: studio.classId,
      sessionId,
    });

    expect(
      await errorCode(
        studio.coach.mutation(api.roster.promoteFromWaitlist, {
          entryId: waiting.entryId,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("SESSION_FULL");
    await t.mutation(api.booking.cancel, { token: first.token });
    const promoted = await studio.coach.mutation(api.roster.promoteFromWaitlist, {
      entryId: waiting.entryId,
      studioId: studio.studioId,
    });
    const view = await t.query(api.booking.byToken, { now: Date.now(), token: promoted.token });
    expect(view).toMatchObject({
      customer: { email: "c@example.com" },
      order: { paymentMethod: "on_site", status: "pending" },
    });
    const roster = await studio.coach.query(api.schedule.session, {
      sessionId,
      studioId: studio.studioId,
    });
    expect(roster.session).toMatchObject({ bookedCount: 2, waitlistCount: 0 });
    expect(roster.waitlist[0]?.entry.status).toBe("promoted");
    const promotedClient = await studio.coach.query(api.clients.get, {
      customerId: roster.waitlist[0]!.customer._id,
      studioId: studio.studioId,
    });
    expect(promotedClient.waitlist).toMatchObject([
      { offeringTitle: promotedClient.orders[0]!.offeringTitle, status: "promoted" },
    ]);
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.promoteFromWaitlist, {
          entryId: waiting.entryId,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
  });

  test("a course queue promotes into every session; too late once it starts", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const first = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({ email: "a@example.com" }),
      offeringId: studio.courseId,
    });
    const queued = await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "b@example.com" }),
      offeringId: studio.courseId,
      sessionId: null,
    });
    const late = await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "c@example.com" }),
      offeringId: studio.courseId,
      sessionId: null,
    });
    await t.mutation(api.booking.cancel, { token: first.token });
    const promoted = await studio.coach.mutation(api.roster.promoteFromWaitlist, {
      entryId: queued.entryId,
      studioId: studio.studioId,
    });
    expect(
      (await t.query(api.booking.byToken, { now: Date.now(), token: promoted.token }))?.sessions,
    ).toHaveLength(8);
    const roster = await studio.coach.query(api.schedule.session, {
      sessionId: (await t.query(api.booking.byToken, { now: Date.now(), token: promoted.token }))!
        .sessions[0]!.sessionId,
      studioId: studio.studioId,
    });
    expect(roster.waitlist.map((row) => row.entry.status)).toStrictEqual(["promoted", "waiting"]);

    setClock("2027-03-17T10:00:00.000Z");
    expect(
      await errorCode(
        studio.coach.mutation(api.roster.promoteFromWaitlist, {
          entryId: late.entryId,
          studioId: studio.studioId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
  });
});

describe("schedule and clients", () => {
  test("a week's range, past sessions page by page, and a client's history", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const booked = await paidBooking(t, { coach: studio, email: "sara@example.com", index: 0 });
    const week = await studio.coach.query(api.schedule.range, {
      from: Date.parse(MONDAY),
      studioId: studio.studioId,
      to: Date.parse(MONDAY) + 7 * DAY,
    });
    expect(week.map((day) => day.localDate)).toStrictEqual(["2027-03-16", "2027-03-17"]);
    expect(week[0]?.rows[0]).toMatchObject({
      offering: { kind: "class" },
      session: { bookedCount: 1 },
    });
    expect(
      await errorCode(
        studio.coach.query(api.schedule.range, {
          from: 0,
          studioId: studio.studioId,
          to: 40 * DAY,
        }),
      ),
    ).toBe("INVALID_INPUT");

    const now = setClock("2027-04-20T09:00:00.000Z");
    const page = await studio.coach.query(api.schedule.past, {
      now,
      paginationOpts: { cursor: null, numItems: 3 },
      studioId: studio.studioId,
    });
    expect(page.page).toHaveLength(3);
    expect(page.page[0]!.session.startsAt).toBeGreaterThan(page.page[1]!.session.startsAt);
    expect(page.isDone).toBe(false);

    const customerId = (await t.run(async (ctx) => await ctx.db.query("customers").first()))!._id;
    await studio.coach.mutation(api.clients.updateNotes, {
      customerId,
      notes: " Knäskada ",
      studioId: studio.studioId,
    });
    expect(
      await errorCode(
        studio.coach.mutation(api.clients.updateNotes, {
          customerId,
          notes: "x".repeat(2001),
          studioId: studio.studioId,
        }),
      ),
    ).toBe("INVALID_INPUT");
    const client = await studio.coach.query(api.clients.get, {
      customerId,
      studioId: studio.studioId,
    });
    expect(client.customer.notes).toBe("Knäskada");
    expect(client.history).toMatchObject([
      { booking: { orderId: booked.order._id }, offering: { kind: "class" } },
    ]);
    expect(client.orders).toHaveLength(1);
    expect(client.orders[0]?.offeringTitle).toStrictEqual(client.history[0]?.offering.title);
    expect(client.waitlist).toStrictEqual([]);
    const roster = await studio.coach.query(api.schedule.session, {
      sessionId: studio.sessions[0]!._id,
      studioId: studio.studioId,
    });
    expect(roster.roster[0]?.customer.notes).toBe("Knäskada");
  });
});

describe("dashboard", () => {
  test("revenue by month, this week's bookings, attendance, fill, today and new clients", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const empty = await studio.coach.query(api.dashboard.stats, {
      now: Date.parse(MONDAY),
      studioId: studio.studioId,
    });
    expect(empty).toMatchObject({
      attendanceRate: null,
      bookingsThisWeek: 0,
      fillRate: null,
      newClientsThisMonth: 0,
    });

    const a = await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    const b = await paidBooking(t, { coach: studio, email: "b@example.com", index: 0 });
    await paidBooking(t, { coach: studio, email: "c@example.com", index: 1 });
    setClock("2027-03-16T19:30:00.000Z");
    await studio.coach.mutation(api.roster.setAttendance, {
      bookingId: a.sessions[0]!.bookingId,
      status: "attended",
      studioId: studio.studioId,
    });
    await studio.coach.mutation(api.roster.setAttendance, {
      bookingId: b.sessions[0]!.bookingId,
      status: "noShow",
      studioId: studio.studioId,
    });

    const stats = await studio.coach.query(api.dashboard.stats, {
      now: Date.parse("2027-03-16T20:00:00.000Z"),
      studioId: studio.studioId,
    });
    expect(stats).toMatchObject({
      attendanceRate: 0.5,
      bookingsThisWeek: 2,
      currency: "SEK",
      fillRate: 1,
      newClientsThisMonth: 3,
      revenue: { lastMonthOre: 0, thisMonthOre: 60_000 },
    });
    expect(stats.today.map((row) => row.session.localDate)).toStrictEqual(["2027-03-16"]);

    const april = await studio.coach.query(api.dashboard.stats, {
      now: Date.parse("2027-04-02T10:00:00.000Z"),
      studioId: studio.studioId,
    });
    expect(april.revenue).toStrictEqual({
      lastMonthOre: 60_000,
      otherCurrencies: [],
      thisMonthOre: 0,
    });
  });

  test("after a currency change, revenue and lifetime values never add currencies together", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const sek = await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    const settings = await studio.coach.query(api.studios.settings, { studioId: studio.studioId });
    const s = settings.studio;
    await studio.coach.mutation(api.studios.updateSettings, {
      settings: {
        about: s.about,
        accent: s.accent,
        cancellationWindowHours: s.cancellationWindowHours,
        contact: s.contact,
        currency: "EUR",
        defaultLocale: s.defaultLocale,
        languages: s.languages,
        location: s.location,
        name: s.name,
        tagline: s.tagline,
        theme: currentTheme(s.theme),
        timeZone: s.timeZone,
      },
      studioId: studio.studioId,
    });
    const eur = await paidBooking(t, { coach: studio, email: "b@example.com", index: 1 });
    // The new order is in euros; the old one keeps its kronor.
    const view = await t.query(api.booking.byToken, { now: Date.now(), token: eur.token });
    expect(view?.order.currency).toBe("EUR");
    expect(
      (await t.query(api.booking.byToken, { now: Date.now(), token: sek.token }))?.order.currency,
    ).toBe("SEK");

    const stats = await studio.coach.query(api.dashboard.stats, {
      now: Date.now(),
      studioId: studio.studioId,
    });
    expect(stats.currency).toBe("EUR");
    expect(stats.revenue).toStrictEqual({
      lastMonthOre: 0,
      otherCurrencies: [{ currency: "SEK", lastMonthOre: 0, thisMonthOre: 20_000 }],
      thisMonthOre: 20_000,
    });
    // A month on, both are last month's, still apart.
    const april = await studio.coach.query(api.dashboard.stats, {
      now: Date.parse("2027-04-15T10:00:00.000Z"),
      studioId: studio.studioId,
    });
    expect(april.revenue).toStrictEqual({
      lastMonthOre: 20_000,
      otherCurrencies: [{ currency: "SEK", lastMonthOre: 20_000, thisMonthOre: 0 }],
      thisMonthOre: 0,
    });
    // The client who paid in kronor has no lifetime value in euros once recounted.
    await vi.waitFor(async () => {
      const clients = await studio.coach.query(api.clients.list, {
        order: "name",
        paginationOpts: { cursor: null, numItems: 10 },
        studioId: studio.studioId,
      });
      expect(clients.page.map((client) => [client.email, client.lifetimeValueOre])).toStrictEqual([
        ["a@example.com", 0],
        ["b@example.com", 20_000],
      ]);
    });
  });
});

describe("the schedule cron", () => {
  test("closes the queues of sessions that have started", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await studioWithClassAndCourse(t);
    const sessionId = studio.sessions[0]!._id;
    const first = await paidBooking(t, { coach: studio, email: "a@example.com", index: 0 });
    await paidBooking(t, { coach: studio, email: "b@example.com", index: 0 });
    const promoted = await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "c@example.com" }),
      offeringId: studio.classId,
      sessionId,
    });
    await t.mutation(api.booking.joinWaitlist, {
      customer: bookingCustomer({ email: "d@example.com" }),
      offeringId: studio.classId,
      sessionId,
    });
    await t.mutation(api.booking.cancel, { token: first.token });
    await studio.coach.mutation(api.roster.promoteFromWaitlist, {
      entryId: promoted.entryId,
      studioId: studio.studioId,
    });

    setClock("2027-03-16T18:00:00.000Z");
    await t.mutation(internal.sessionGeneration.expandStudio, { studioId: studio.studioId });
    const roster = await studio.coach.query(api.schedule.session, {
      sessionId,
      studioId: studio.studioId,
    });
    expect(roster.session.waitlistCount).toBe(0);
    expect(roster.waitlist.map((row) => row.entry.status)).toStrictEqual(["promoted", "expired"]);
  });

  test("pages through every studio, and skips one that is gone", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studioIds = await t.run(async (ctx) => {
      const ids = [];
      for (let index = 0; index < 26; index++) {
        ids.push(
          await ctx.db.insert("studios", {
            about: { en: "", sv: "" },
            accent: "clay",
            bookingState: "open",
            cancellationWindowHours: 24,
            contact: { email: null, instagram: null, phone: null },
            createdAt: 0,
            currency: "SEK",
            defaultLocale: "sv",
            feeBasisPoints: 0,
            handle: null,
            isDemo: false,
            languages: ["sv"],
            live: false,
            location: null,
            name: `Studio ${index}`,
            placeholderId: `c-aaaa${index}`,
            tagline: { en: "", sv: "" },
            theme: "chalkboard",
            timeZone: "Europe/Stockholm",
          }),
        );
      }
      return ids;
    });
    await t.mutation(internal.sessionGeneration.expandAll, { cursor: null });
    const scheduled = await t.run(
      async (ctx) => await ctx.db.system.query("_scheduled_functions").collect(),
    );
    expect(scheduled.filter((job) => job.name === "sessionGeneration:expandStudio")).toHaveLength(
      25,
    );
    expect(scheduled.filter((job) => job.name === "sessionGeneration:expandAll")).toHaveLength(1);

    await t.run(async (ctx) => {
      await ctx.db.delete("studios", studioIds[0]!);
    });
    expect(
      await t.mutation(internal.sessionGeneration.expandStudio, { studioId: studioIds[0]! }),
    ).toBe(0);
  });
});
