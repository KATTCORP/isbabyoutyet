import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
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

/** Monday 15 March 2027, 09:00 UTC (10:00 in Stockholm). */
const MONDAY = "2027-03-15T09:00:00.000Z";

type SmallStudio = CoachStudio & {
  classId: Id<"offerings">;
  classSessions: Array<Doc<"sessions">>;
  courseId: Id<"offerings">;
  draftId: Id<"offerings">;
  draftSession: Id<"sessions">;
};

/** A studio with a 2-seat Tuesday class, a 2-seat three-week course, a PT slot and a draft. */
async function smallStudio(t: TestBackend): Promise<SmallStudio> {
  const elin = await coachWithStudio(t, { name: "Kraft", subject: "elin" });
  const studioId = elin.studioId;
  await elin.coach.mutation(api.studios.claimHandle, { handle: "kraft", studioId });
  const classId = await elin.coach.mutation(api.offerings.create, {
    kind: "class",
    offering: offeringInput({ capacity: 2, weekly: { startLocal: "18:30", weekday: 2 } }),
    studioId,
  });
  await elin.coach.mutation(api.offerings.publish, { offeringId: classId, studioId });
  const courseId = await elin.coach.mutation(api.offerings.create, {
    kind: "course",
    offering: offeringInput({ capacity: 2, priceOre: 60_000, title: { en: "Course", sv: "Kurs" } }),
    studioId,
  });
  await elin.coach.mutation(api.offerings.addSessions, {
    offeringId: courseId,
    sessions: ["2027-03-17", "2027-03-24", "2027-03-31"].map((localDate) => ({
      localDate,
      location: null,
      startLocal: "10:00",
    })),
    studioId,
  });
  await elin.coach.mutation(api.offerings.publish, { offeringId: courseId, studioId });
  const draftId = await elin.coach.mutation(api.offerings.create, {
    kind: "pt",
    offering: offeringInput({ capacity: 1, title: { en: "Secret", sv: "Hemlig" } }),
    studioId,
  });
  const [draftSession] = await elin.coach.mutation(api.offerings.addSessions, {
    offeringId: draftId,
    sessions: [{ localDate: "2027-03-16", location: null, startLocal: "07:00" }],
    studioId,
  });
  const classSessions = (
    await elin.coach.query(api.offerings.get, { now: Date.now(), offeringId: classId, studioId })
  ).sessions;
  return { ...elin, classId, classSessions, courseId, draftId, draftSession: draftSession! };
}

async function book(t: TestBackend, opts: { email: string; sessionId: Id<"sessions"> }) {
  return await t.mutation(api.booking.bookSession, {
    customer: bookingCustomer({ email: opts.email, name: opts.email.split("@")[0] }),
    sessionId: opts.sessionId,
  });
}

describe("public pages", () => {
  test("show published offerings, never drafts", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);

    const page = await t.query(api.publicStudio.page, { slug: "kraft" });
    if (page?.kind !== "studio") {
      throw new Error("expected a studio page");
    }
    expect(page.offerings.map((offering) => offering.kind).toSorted()).toStrictEqual([
      "class",
      "course",
    ]);
    expect(page.offerings.find((offering) => offering.kind === "course")?.course).toStrictEqual({
      firstStartsAt: Date.parse("2027-03-17T09:00:00.000Z"),
      lastStartsAt: Date.parse("2027-03-31T08:00:00.000Z"),
      sessionCount: 3,
    });
    expect(JSON.stringify(page)).not.toContain("Secret");
    expect(JSON.stringify(page)).not.toContain("feeBasisPoints");

    expect(
      await t.query(api.publicStudio.offering, { now: clock.now, offeringId: studio.draftId }),
    ).toBeNull();
    expect(
      await t.query(api.publicStudio.session, { now: clock.now, sessionId: studio.draftSession }),
    ).toBeNull();

    const schedule = await t.query(api.publicStudio.schedule, {
      now: clock.now,
      slug: "kraft",
      weeks: 1,
    });
    expect(schedule?.days.map((day) => day.localDate)).toStrictEqual(["2027-03-16", "2027-03-17"]);
    expect(schedule?.days[0]?.sessions).toMatchObject([
      { availability: "open", kind: "class", spotsLeft: 2, waitlistOpen: false },
    ]);
    expect(
      await t.query(api.publicStudio.schedule, { now: clock.now, slug: "nobody-here", weeks: 1 }),
    ).toBeNull();
    expect(
      await t.query(api.publicStudio.offering, { now: clock.now, offeringId: "not-an-id" }),
    ).toBeNull();
    expect(
      await t.query(api.publicStudio.offering, { now: clock.now, offeringId: studio.studioId }),
    ).toBeNull();
    expect(
      await t.query(api.publicStudio.session, { now: clock.now, sessionId: "not-an-id" }),
    ).toBeNull();
  });

  test("an offering's page and a session's page", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);

    const course = await t.query(api.publicStudio.offering, {
      now: clock.now,
      offeringId: studio.courseId,
    });
    expect(course?.course).toStrictEqual({
      availability: "open",
      spotsLeft: 2,
      waitlistCount: 0,
      waitlistOpen: false,
    });
    expect(course?.sessions).toHaveLength(3);
    const drop = await t.query(api.publicStudio.offering, {
      now: clock.now,
      offeringId: studio.classId,
    });
    expect(drop?.course).toBeNull();
    expect(drop?.sessions.length).toBe(12);

    const session = await t.query(api.publicStudio.session, {
      now: clock.now,
      sessionId: studio.classSessions[0]!._id,
    });
    expect(session).toMatchObject({
      session: { availability: "open", localDate: "2027-03-16" },
      studio: { slug: "kraft" },
    });
  });
});

describe("booking a session", () => {
  test("books, reuses the customer, and fills up", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const sessionId = studio.classSessions[0]!._id;

    const first = await t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({
        email: " Sara@Example.com ",
        marketingConsent: true,
        name: " Sara ",
      }),
      sessionId,
    });
    expect(first).toMatchObject({
      cancellation: { state: "allowed", until: Date.parse("2027-03-15T17:30:00.000Z") },
      customer: { email: "sara@example.com", name: "Sara" },
      order: { paymentMethod: "on_site", status: "pending", totalOre: 20_000 },
      sessions: [{ bookingStatus: "confirmed", icsSequence: 0, sessionStatus: "scheduled" }],
      studio: { slug: "kraft" },
    });
    expect(first.token).toMatch(/^[a-z2-7]{32}$/);

    expect(await errorCode(book(t, { email: "sara@example.com", sessionId }))).toBe(
      "ALREADY_BOOKED",
    );
    // The same client booking another session is the same customer.
    await book(t, { email: "sara@example.com", sessionId: studio.classSessions[1]!._id });
    await t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "maja@example.com", name: "Maja" }),
      sessionId,
    });
    expect(await errorCode(book(t, { email: "ida@example.com", sessionId }))).toBe("SESSION_FULL");

    const roster = await studio.coach.query(api.schedule.session, {
      sessionId,
      studioId: studio.studioId,
    });
    expect(roster.session.bookedCount).toBe(2);
    const clients = await studio.coach.query(api.clients.list, {
      order: "name",
      paginationOpts: { cursor: null, numItems: 10 },
      studioId: studio.studioId,
    });
    expect(clients.page.map((client) => [client.name, client.bookingCount])).toStrictEqual([
      ["Maja", 1],
      ["Sara", 2],
    ]);
    expect(clients.page[1]?.marketingConsentAt).not.toBeNull();
  });

  test("refuses drafts, courses, started, cancelled, paused and the demo", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const courseSession = (await t.query(api.publicStudio.offering, {
      now: Date.now(),
      offeringId: studio.courseId,
    }))!.sessions[0]!._id;

    expect(
      await errorCode(book(t, { email: "a@example.com", sessionId: studio.draftSession })),
    ).toBe("NOT_FOUND");
    expect(await errorCode(book(t, { email: "a@example.com", sessionId: courseSession }))).toBe(
      "NOT_BOOKABLE",
    );
    expect(
      await errorCode(
        t.mutation(api.booking.bookSession, {
          customer: bookingCustomer({ email: "not-an-email" }),
          sessionId: studio.classSessions[0]!._id,
        }),
      ),
    ).toBe("INVALID_INPUT");
    expect(
      await errorCode(
        t.mutation(api.booking.bookSession, {
          customer: bookingCustomer({ name: "  " }),
          sessionId: studio.classSessions[0]!._id,
        }),
      ),
    ).toBe("INVALID_INPUT");

    await studio.coach.mutation(api.roster.cancelSession, {
      reason: "Sick",
      sessionId: studio.classSessions[1]!._id,
      studioId: studio.studioId,
    });
    expect(
      await errorCode(book(t, { email: "a@example.com", sessionId: studio.classSessions[1]!._id })),
    ).toBe("NOT_BOOKABLE");

    await studio.coach.mutation(api.studios.setBookingState, {
      bookingState: "paused",
      studioId: studio.studioId,
    });
    expect(
      await errorCode(book(t, { email: "a@example.com", sessionId: studio.classSessions[0]!._id })),
    ).toBe("BOOKING_PAUSED");
    await studio.coach.mutation(api.studios.setBookingState, {
      bookingState: "open",
      studioId: studio.studioId,
    });

    setClock("2027-03-16T18:00:00.000Z");
    expect(
      await errorCode(book(t, { email: "a@example.com", sessionId: studio.classSessions[0]!._id })),
    ).toBe("NOT_BOOKABLE");

    await t.run(async (ctx) => {
      await ctx.db.patch("studios", studio.studioId, { isDemo: true });
    });
    expect(
      await errorCode(book(t, { email: "a@example.com", sessionId: studio.classSessions[2]!._id })),
    ).toBe("DEMO_STUDIO");
    const missing = studio.classSessions[3]!._id;
    await t.run(async (ctx) => {
      await ctx.db.delete("sessions", missing);
    });
    expect(await errorCode(book(t, { email: "a@example.com", sessionId: missing }))).toBe(
      "NOT_FOUND",
    );
  });
});

describe("booking a course", () => {
  test("one order, a seat in every session, the price split over them", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const booked = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({ email: "maja@example.com" }),
      offeringId: studio.courseId,
    });
    expect(booked.order.totalOre).toBe(60_000);
    expect(booked.sessions.map((session) => session.localDate)).toStrictEqual([
      "2027-03-17",
      "2027-03-24",
      "2027-03-31",
    ]);
    const bookings = await t.run(async (ctx) => await ctx.db.query("bookings").collect());
    expect(bookings.map((booking) => booking.priceOre)).toStrictEqual([20_000, 20_000, 20_000]);

    expect(
      await errorCode(
        t.mutation(api.booking.bookCourse, {
          customer: bookingCustomer({ email: "maja@example.com" }),
          offeringId: studio.courseId,
        }),
      ),
    ).toBe("ALREADY_BOOKED");
    await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({ email: "ida@example.com" }),
      offeringId: studio.courseId,
    });
    expect(
      await errorCode(
        t.mutation(api.booking.bookCourse, {
          customer: bookingCustomer({ email: "eva@example.com" }),
          offeringId: studio.courseId,
        }),
      ),
    ).toBe("SESSION_FULL");
    expect(
      (await t.query(api.publicStudio.offering, { now: Date.now(), offeringId: studio.courseId }))
        ?.course,
    ).toMatchObject({
      availability: "full",
      spotsLeft: 0,
      waitlistOpen: true,
    });
    expect(
      await errorCode(
        t.mutation(api.booking.bookCourse, {
          customer: bookingCustomer({}),
          offeringId: studio.classId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
  });

  test("enrolment closes when the course starts", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    setClock("2027-03-17T09:30:00.000Z");
    expect(
      await errorCode(
        t.mutation(api.booking.bookCourse, {
          customer: bookingCustomer({}),
          offeringId: studio.courseId,
        }),
      ),
    ).toBe("COURSE_STARTED");
    expect(
      (await t.query(api.publicStudio.offering, { now: Date.now(), offeringId: studio.courseId }))
        ?.course?.availability,
    ).toBe("started");
  });

  test("a course without sessions can't be booked", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    await t.run(async (ctx) => {
      for (const session of await ctx.db.query("sessions").collect()) {
        if (session.offeringId === studio.courseId) {
          await ctx.db.delete("sessions", session._id);
        }
      }
    });
    expect(
      await errorCode(
        t.mutation(api.booking.bookCourse, {
          customer: bookingCustomer({}),
          offeringId: studio.courseId,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
    expect(
      (await t.query(api.publicStudio.offering, { now: Date.now(), offeringId: studio.courseId }))
        ?.course,
    ).toStrictEqual({
      availability: "cancelled",
      spotsLeft: 0,
      waitlistCount: 0,
      waitlistOpen: false,
    });
  });
});

describe("waiting lists", () => {
  test("a full session queues people in order; open ones say book instead", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const sessionId = studio.classSessions[0]!._id;
    const join = (email: string) =>
      t.mutation(api.booking.joinWaitlist, {
        customer: bookingCustomer({ email }),
        offeringId: studio.classId,
        sessionId,
      });

    expect(await errorCode(join("eva@example.com"))).toBe("SPOTS_LEFT");
    await book(t, { email: "sara@example.com", sessionId });
    await book(t, { email: "maja@example.com", sessionId });
    expect(await errorCode(join("sara@example.com"))).toBe("ALREADY_BOOKED");
    expect(await join("eva@example.com")).toMatchObject({ place: 1 });
    expect(await join("ida@example.com")).toMatchObject({ place: 2 });
    expect(await errorCode(join("eva@example.com"))).toBe("ALREADY_ON_WAITLIST");

    const row = (await t.query(api.publicStudio.session, { now: clock.now, sessionId }))?.session;
    expect(row).toMatchObject({ availability: "full", waitlistCount: 2, waitlistOpen: true });

    expect(
      await errorCode(
        t.mutation(api.booking.joinWaitlist, {
          customer: bookingCustomer({}),
          offeringId: studio.courseId,
          sessionId,
        }),
      ),
    ).toBe("NOT_FOUND");
    expect(
      await errorCode(
        t.mutation(api.booking.joinWaitlist, {
          customer: bookingCustomer({}),
          offeringId: studio.classId,
          sessionId: null,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
    setClock("2027-03-16T18:00:00.000Z");
    expect(await errorCode(join("late@example.com"))).toBe("NOT_BOOKABLE");
  });

  test("a full course queues on the course", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    for (const email of ["a@example.com", "b@example.com"]) {
      await t.mutation(api.booking.bookCourse, {
        customer: bookingCustomer({ email }),
        offeringId: studio.courseId,
      });
    }
    expect(
      await t.mutation(api.booking.joinWaitlist, {
        customer: bookingCustomer({ email: "c@example.com" }),
        offeringId: studio.courseId,
        sessionId: null,
      }),
    ).toMatchObject({ place: 1 });
    expect(
      (await t.query(api.publicStudio.offering, { now: clock.now, offeringId: studio.courseId }))
        ?.course,
    ).toMatchObject({
      waitlistCount: 1,
    });
  });
});

describe("the booking link", () => {
  test("shows the booking and cancels it inside the window, with a full refund", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const booked = await book(t, {
      email: "sara@example.com",
      sessionId: studio.classSessions[0]!._id,
    });
    await studio.coach.mutation(api.roster.markOrderPaid, {
      orderId: booked.order._id,
      studioId: studio.studioId,
    });

    expect(
      await t.query(api.booking.byToken, { now: clock.now, token: booked.token }),
    ).toMatchObject({
      order: { status: "paid" },
    });
    expect(await t.query(api.booking.byToken, { now: clock.now, token: "nope" })).toBeNull();
    expect(await t.query(api.booking.byToken, { now: clock.now, token: "" })).toBeNull();

    const cancelled = await t.mutation(api.booking.cancel, { token: booked.token });
    expect(cancelled).toMatchObject({
      cancellation: { state: "nothingToCancel" },
      order: { refundedOre: 20_000, status: "refunded" },
      sessions: [{ bookingStatus: "cancelled" }],
    });
    expect(await errorCode(t.mutation(api.booking.cancel, { token: booked.token }))).toBe(
      "NOT_BOOKABLE",
    );
    expect(await errorCode(t.mutation(api.booking.cancel, { token: "nope" }))).toBe("NOT_FOUND");
    const session = await t.query(api.publicStudio.session, {
      now: clock.now,
      sessionId: studio.classSessions[0]!._id,
    });
    expect(session?.session.spotsLeft).toBe(2);
  });

  test("an unpaid booking cancelled from the link is just cancelled", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const booked = await book(t, {
      email: "sara@example.com",
      sessionId: studio.classSessions[0]!._id,
    });
    expect((await t.mutation(api.booking.cancel, { token: booked.token })).order).toMatchObject({
      refundedOre: 0,
      status: "cancelled",
    });
  });

  test("after the window closes the client can't cancel", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const booked = await book(t, {
      email: "sara@example.com",
      sessionId: studio.classSessions[0]!._id,
    });
    const now = setClock("2027-03-15T18:00:00.000Z");
    expect(
      (await t.query(api.booking.byToken, { now, token: booked.token }))?.cancellation.state,
    ).toBe("windowPassed");
    expect(await errorCode(t.mutation(api.booking.cancel, { token: booked.token }))).toBe(
      "CANCELLATION_WINDOW_PASSED",
    );
  });

  test("a course that has started can't be cancelled from the link", async () => {
    using _clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    const booked = await t.mutation(api.booking.bookCourse, {
      customer: bookingCustomer({}),
      offeringId: studio.courseId,
    });
    const now = setClock("2027-03-18T09:00:00.000Z");
    expect(
      (await t.query(api.booking.byToken, { now, token: booked.token }))?.cancellation,
    ).toStrictEqual({
      state: "courseStarted",
      until: null,
    });
    expect(await errorCode(t.mutation(api.booking.cancel, { token: booked.token }))).toBe(
      "NOT_BOOKABLE",
    );
  });

  test("returning clients keep their first consent; a cancelled session has no queue; gone sessions show nothing", async () => {
    using clock = frozenClock(MONDAY);
    const t = setupBackend();
    const studio = await smallStudio(t);
    await book(t, { email: "sara@example.com", sessionId: studio.classSessions[0]!._id });
    await t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({
        email: "sara@example.com",
        locale: "en-GB",
        marketingConsent: true,
      }),
      sessionId: studio.classSessions[1]!._id,
    });
    const consentAt = (await t.run(async (ctx) => await ctx.db.query("customers").first()))!
      .marketingConsentAt;
    expect(consentAt).toBe(clock.now);
    await t.mutation(api.booking.bookSession, {
      customer: bookingCustomer({ email: "sara@example.com", marketingConsent: false }),
      sessionId: studio.classSessions[2]!._id,
    });
    const customer = (await t.run(async (ctx) => await ctx.db.query("customers").first()))!;
    expect(customer).toMatchObject({
      bookingCount: 3,
      locale: "sv",
      marketingConsentAt: consentAt,
    });

    const cancelled = studio.classSessions[3]!._id;
    await studio.coach.mutation(api.roster.cancelSession, {
      reason: "",
      sessionId: cancelled,
      studioId: studio.studioId,
    });
    expect(
      await errorCode(
        t.mutation(api.booking.joinWaitlist, {
          customer: bookingCustomer({}),
          offeringId: studio.classId,
          sessionId: cancelled,
        }),
      ),
    ).toBe("NOT_BOOKABLE");
    await t.run(async (ctx) => {
      await ctx.db.delete("sessions", cancelled);
    });
    expect(
      await t.query(api.publicStudio.session, { now: clock.now, sessionId: cancelled }),
    ).toBeNull();
  });
});
