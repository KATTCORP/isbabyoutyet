import { expect, test } from "vitest";
import { bookingReferenceFromBytes } from "./bookings";
import type { BookableCourse, BookingProblem, BookingRequest } from "./bookingRules";
import {
  checkBooking,
  normalizeEmail,
  normalizePostalCode,
  normalizeSwedishMobile,
} from "./bookingRules";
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
    address: { city: "  Malmö ", postalCode: "21134", street: " Storgatan   1 " },
    email: " Anna@Example.COM ",
    name: "  Anna   Andersson ",
    // From Skatteverket's published test numbers.
    personalNumber: "18900101-9802",
    phone: "070-123 45 67",
    ...overrides,
  };
}

function request(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    details: {
      babyAge: " 4 månader ",
      experience: "new",
      instagramHandle: "@anna.tranar",
      joinGroupChat: true,
      note: "  Lite ont i axeln ",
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
        experience: "new",
        instagramHandle: "anna.tranar",
        joinGroupChat: true,
        note: "Lite ont i axeln",
      },
      participant: {
        address: { city: "Malmö", postalCode: "211 34", street: "Storgatan 1" },
        email: "anna@example.com",
        name: "Anna Andersson",
        personalNumber: "189001019802",
        phone: "46701234567",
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

test("a personnummer that isn't one is refused, whatever else is right", () => {
  const refused = ["", "18900101-9803", "19850230-9803", "20270101-0007", "not a number"];
  for (const personalNumber of refused) {
    expect(problemsOf(MAMMA, { participant: participant({ personalNumber }) })).toEqual([
      "PERSONAL_NUMBER_INVALID",
    ]);
  }
  for (const personalNumber of ["189001019802", "900101-9802", "9001019802"]) {
    const result = checkBooking({
      course: MAMMA,
      request: request({ participant: participant({ personalNumber }) }),
      today: TODAY,
    });
    expect(result.ok).toBe(true);
  }
});

test("each part of the address is checked on its own", () => {
  const cases: Array<[Participant["address"], Array<BookingProblem>]> = [
    [{ city: "Malmö", postalCode: "211 34", street: " " }, ["ADDRESS_STREET_INVALID"]],
    [{ city: "Malmö", postalCode: "2113", street: "Storgatan 1" }, ["ADDRESS_POSTAL_CODE_INVALID"]],
    [{ city: "", postalCode: "211 34", street: "Storgatan 1" }, ["ADDRESS_CITY_INVALID"]],
    [
      { city: "x".repeat(61), postalCode: "abcde", street: "x".repeat(101) },
      ["ADDRESS_STREET_INVALID", "ADDRESS_POSTAL_CODE_INVALID", "ADDRESS_CITY_INVALID"],
    ],
  ];
  for (const [address, expected] of cases) {
    expect(problemsOf(MAMMA, { participant: participant({ address }) })).toEqual(expected);
  }
});

test("postal codes are five digits, stored as NNN NN", () => {
  expect(normalizePostalCode("21134")).toBe("211 34");
  expect(normalizePostalCode(" 211 34 ")).toBe("211 34");
  expect(normalizePostalCode("2 1 1 3 4")).toBe("211 34");
  expect(normalizePostalCode("01134")).toBeNull();
  expect(normalizePostalCode("211-34")).toBeNull();
  expect(normalizePostalCode("211345")).toBeNull();
  expect(normalizePostalCode("")).toBeNull();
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
          instagramHandle: "not a handle!",
          note: "x".repeat(2001),
        },
        participant: {
          address: { city: "", postalCode: "", street: "" },
          email: "nope",
          name: "A",
          personalNumber: "1",
          phone: "08-123 456",
        },
        sessionIds: ["tue", "tue", "fri"],
      },
    ),
  ).toEqual([
    "COURSE_NOT_OPEN",
    "SESSION_DUPLICATE",
    "SESSION_UNKNOWN",
    "PRICE_MISSING",
    "NAME_INVALID",
    "EMAIL_INVALID",
    "PHONE_INVALID",
    "PERSONAL_NUMBER_INVALID",
    "ADDRESS_STREET_INVALID",
    "ADDRESS_POSTAL_CODE_INVALID",
    "ADDRESS_CITY_INVALID",
    "NOTE_TOO_LONG",
    "BABY_AGE_TOO_LONG",
    "INSTAGRAM_INVALID",
  ]);
});

test("no days, a missing course and a closed course are refused", () => {
  expect(problemsOf(MAMMA, { sessionIds: [] })).toEqual(["SESSIONS_EMPTY"]);
  expect(problemsOf(null)).toEqual(["COURSE_NOT_FOUND"]);
  for (const status of ["draft", "full", "closed"] as const) {
    expect(problemsOf({ ...MAMMA, status })).toEqual(["COURSE_NOT_OPEN"]);
  }
});

test("Swedish mobile numbers are accepted in the ways people write them", () => {
  for (const written of [
    "0701234567",
    "070-123 45 67",
    "+46 70 123 45 67",
    "0046701234567",
    "+46 (0)70 123 45 67",
    "46701234567",
  ]) {
    expect(normalizeSwedishMobile(written)).toBe("46701234567");
  }
  for (const written of ["", "08-123 456 78", "+47 912 34 567", "070123456", "07012345678"]) {
    expect(normalizeSwedishMobile(written)).toBeNull();
  }
});

test("emails are trimmed and lowercased, or refused", () => {
  expect(normalizeEmail("  Anna@Example.COM ")).toBe("anna@example.com");
  expect(normalizeEmail("anna@example")).toBeNull();
  expect(normalizeEmail("anna example@example.com")).toBeNull();
  expect(normalizeEmail(`${"a".repeat(250)}@example.com`)).toBeNull();
});

test("booking references are SBS and eight unambiguous characters", () => {
  expect(bookingReferenceFromBytes(new Uint8Array([0, 1, 2, 3, 28, 29, 30, 31]))).toBe(
    "SBSABCD6789",
  );
  const random = bookingReferenceFromBytes(crypto.getRandomValues(new Uint8Array(8)));
  expect(random).toMatch(/^SBS[A-HJ-NP-Z2-9]{8}$/);
  expect(() => bookingReferenceFromBytes(new Uint8Array(7))).toThrow("exactly 8");
});
