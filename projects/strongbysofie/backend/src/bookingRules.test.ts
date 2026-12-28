import { expect, test } from "vitest";
import {
  bookingDetailsFromStored,
  bookingReferenceFromBytes,
  participantNamePartsFromStored,
} from "./bookings";
import type { BookableCourse, BookingRequest } from "./bookingRules";
import { checkBooking, normalizeEmail } from "./bookingRules";
import { PLACEHOLDER_COURSES } from "./courses";

const MAMMA = PLACEHOLDER_COURSES[0];
const TJEJ = PLACEHOLDER_COURSES[1];
if (!MAMMA || !TJEJ) {
  throw new Error("expected placeholder courses");
}

const TODAY = "2026-12-16";

type Participant = BookingRequest["participant"];

function participant(overrides: Partial<Participant> = {}): Participant {
  return {
    email: " Anna@Example.COM ",
    firstName: "  Anna  Maria ",
    lastName: " von   Andersson  ",
    phone: " 070-174 06 05 ",
    ...overrides,
  };
}

function request(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    details: {
      babyAge: " 4 månader ",
      health: "  Lite ont i axeln ",
      instagramHandle: "@anna.tranar",
    },
    participant: participant(),
    sessionIds: ["tue"],
    ...overrides,
  };
}

function check(course: BookableCourse | null, overrides: Partial<BookingRequest> = {}) {
  return checkBooking({ course, request: request(overrides), today: TODAY });
}

function problemsOf(course: BookableCourse | null, overrides: Partial<BookingRequest> = {}) {
  const result = check(course, overrides);
  return result.ok ? [] : result.problems;
}

test("an accepted booking is normalized and priced from the course", () => {
  expect(check(MAMMA, { sessionIds: ["thu", "tue"] })).toEqual({
    booking: {
      amountSek: 1650,
      details: {
        babyAge: "4 månader",
        health: "Lite ont i axeln",
        instagramHandle: "anna.tranar",
      },
      participant: {
        email: "anna@example.com",
        firstName: "Anna Maria",
        lastName: "von Andersson",
        name: "Anna Maria von Andersson",
        phone: "+46701740605",
      },
      sessionIds: ["thu", "tue"],
      sessionsPerWeek: 2,
    },
    ok: true,
  });
});

test("the price is the course's for the number of days chosen", () => {
  const oneDay = check(MAMMA, { sessionIds: ["thu"] });
  expect(oneDay.ok && oneDay.booking.amountSek).toBe(960);
  const twoDays = check(MAMMA, { sessionIds: ["tue", "thu"] });
  expect(twoDays.ok && twoDays.booking.amountSek).toBe(1650);
  // The women's course has no price for two days a week (and one session).
  expect(problemsOf({ ...TJEJ, prices: [] }, { sessionIds: ["sun"] })).toEqual(["PRICE_MISSING"]);
});

test("health may be empty and holds up to 2000 characters", () => {
  const base = request();
  const empty = check(MAMMA, { details: { ...base.details, health: "  " } });
  expect(empty.ok && empty.booking.details.health).toBe("");
  const longest = check(MAMMA, { details: { ...base.details, health: "x".repeat(2000) } });
  expect(longest.ok).toBe(true);
});

test("a stored row's details read as health, an old row's note as its health", () => {
  expect(
    bookingDetailsFromStored({ babyAge: null, health: "Diastas", instagramHandle: "anna" }),
  ).toEqual({ babyAge: null, health: "Diastas", instagramHandle: "anna" });
  expect(
    bookingDetailsFromStored({
      babyAge: "4 månader",
      experience: "new",
      instagramHandle: null,
      joinGroupChat: true,
      note: "Ont i axeln",
    }),
  ).toEqual({ babyAge: "4 månader", health: "Ont i axeln", instagramHandle: null });
  expect(bookingDetailsFromStored({ babyAge: null, instagramHandle: null })).toEqual({
    babyAge: null,
    health: "",
    instagramHandle: null,
  });
});

test("baby age is only kept for mammaträning", () => {
  const result = check(TJEJ, { sessionIds: ["sun"] });
  expect(result.ok && result.booking.details.babyAge).toBeNull();
});

test("an empty Instagram handle and baby age become null", () => {
  const base = request();
  const result = check(MAMMA, {
    details: { ...base.details, babyAge: "  ", instagramHandle: " " },
  });
  expect(result.ok && result.booking.details).toMatchObject({
    babyAge: null,
    instagramHandle: null,
  });
});

test("every broken rule is reported, in a stable order", () => {
  const base = request();
  expect(
    problemsOf(
      { ...MAMMA, status: "full" },
      {
        details: {
          ...base.details,
          babyAge: "x".repeat(61),
          health: "x".repeat(2001),
          instagramHandle: "not a handle!",
        },
        participant: {
          email: "nope",
          firstName: " ",
          lastName: "x".repeat(61),
          phone: "070-174",
        },
        sessionIds: ["tue", "tue", "fri"],
      },
    ),
  ).toEqual([
    "COURSE_NOT_OPEN",
    "SESSION_DUPLICATE",
    "SESSION_UNKNOWN",
    "PRICE_MISSING",
    "FIRST_NAME_INVALID",
    "LAST_NAME_INVALID",
    "EMAIL_INVALID",
    "PHONE_INVALID",
    "HEALTH_TOO_LONG",
    "BABY_AGE_TOO_LONG",
    "INSTAGRAM_INVALID",
  ]);
});

test("a phone number may be left out, and is otherwise one that can be read", () => {
  const withPhone = (phone: string | null) => check(MAMMA, { participant: participant({ phone }) });
  for (const empty of [null, "", "  "]) {
    const result = withPhone(empty);
    expect(result.ok && result.booking.participant.phone).toBeNull();
  }
  const danish = withPhone("+45 32 12 34 56");
  expect(danish.ok && danish.booking.participant.phone).toBe("+4532123456");
  expect(withPhone("ring mig")).toEqual({ ok: false, problems: ["PHONE_INVALID"] });
});

test("first and last name are each required, 1 to 60 characters once trimmed", () => {
  const named = (firstName: string, lastName: string) =>
    problemsOf(MAMMA, { participant: participant({ firstName, lastName }) });
  expect(named("A", "B")).toEqual([]);
  expect(named("x".repeat(60), ` ${"y".repeat(60)} `)).toEqual([]);
  expect(named("", "Andersson")).toEqual(["FIRST_NAME_INVALID"]);
  expect(named("Anna", "   ")).toEqual(["LAST_NAME_INVALID"]);
  expect(named("x".repeat(61), "y".repeat(61))).toEqual([
    "FIRST_NAME_INVALID",
    "LAST_NAME_INVALID",
  ]);
});

test("a stored participant's name parts, or null for an old row with only the full name", () => {
  expect(participantNamePartsFromStored({ firstName: "Anna", lastName: "Andersson" })).toEqual({
    firstName: "Anna",
    lastName: "Andersson",
  });
  expect(participantNamePartsFromStored({})).toEqual({ firstName: null, lastName: null });
});

test("no days, a missing course and a closed course are refused", () => {
  expect(problemsOf(MAMMA, { sessionIds: [] })).toEqual(["SESSIONS_EMPTY"]);
  expect(problemsOf(null)).toEqual(["COURSE_NOT_FOUND"]);
  for (const status of ["draft", "full", "closed"] as const) {
    expect(problemsOf({ ...MAMMA, status })).toEqual(["COURSE_NOT_OPEN"]);
  }
});

test("an open course is bookable until its last class, and refused the day after", () => {
  // Tuesdays and Thursdays for six weeks from 2027-01-19: the last class is on 2027-02-25.
  const problemsOn = (today: string) => {
    const result = checkBooking({ course: MAMMA, request: request(), today });
    return result.ok ? [] : result.problems;
  };
  // Started, not ended: late joiners are welcome.
  expect(problemsOn("2027-02-01")).toEqual([]);
  expect(problemsOn("2027-02-25")).toEqual([]);
  expect(problemsOn("2027-02-26")).toEqual(["COURSE_ENDED"]);
  // Closed says so already; it is never both.
  expect(
    checkBooking({
      course: { ...MAMMA, status: "closed" },
      request: request(),
      today: "2027-02-26",
    }),
  ).toMatchObject({ problems: ["COURSE_NOT_OPEN"] });
});

test("emails are trimmed and lowercased, or refused", () => {
  expect(normalizeEmail("  Anna@Example.COM ")).toBe("anna@example.com");
  expect(normalizeEmail("anna@example")).toBeNull();
  expect(normalizeEmail("anna example@example.com")).toBeNull();
  expect(normalizeEmail(`${"a".repeat(250)}@example.com`)).toBeNull();
});

test("booking references are six unambiguous characters", () => {
  expect(bookingReferenceFromBytes(new Uint8Array([0, 1, 2, 29, 30, 31]))).toBe("ABC789");
  const random = bookingReferenceFromBytes(crypto.getRandomValues(new Uint8Array(6)));
  expect(random).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  expect(() => bookingReferenceFromBytes(new Uint8Array(7))).toThrow("exactly 6");
});
