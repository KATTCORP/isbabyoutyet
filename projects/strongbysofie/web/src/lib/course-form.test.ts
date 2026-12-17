import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { courseProblems } from "@strongbysofie/backend/src/courseRules";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { normalizePersonalNumber } from "@strongbysofie/backend/src/personalNumber";
import { expect, test } from "vitest";

import {
  blankCourseFormValues,
  chosenVenue,
  copiedCourseFormValues,
  courseFormIssues,
  courseFormValues,
  courseInput,
  endTimeFollowing,
  firstDateOn,
  previewCourse,
  startDayMismatch,
  weekdayOfDate,
} from "@/lib/course-form";
import type { CourseFormValues, FormCourse, VenueOption } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import { venueId } from "@/test/adminFixtures";
import { TEST_SELLER, testBooking, testCourseFormValues } from "@/lib/test-data";

/** Malmö Muay Thai, the default venue. */
const GYM: VenueOption = {
  _id: venueId("venue-gym"),
  address: "Barkgatan 9",
  city: "Malmö",
  isDefault: true,
  name: "Malmö Muay Thai",
};

const PARK: VenueOption = {
  _id: venueId("venue-park"),
  address: "Pildammsvägen 1",
  city: "Malmö",
  isDefault: false,
  name: "Pildammsparken",
};

/** A placeholder course as admin reads it: at Malmö Muay Thai, by id. */
function placeholder(slug: string): Omit<PublicCourse, "venue"> & FormCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  const { venue: _venue, ...fields } = course;
  return { ...fields, venueId: GYM._id };
}

/** Tuesdays and Thursdays from Tuesday 19 January 2027, with notes in both languages. */
const SPRING = placeholder("mammatraning-var-2027");

function paths(values: CourseFormValues) {
  return courseFormIssues(values).map((issue) => issue.path);
}

/** A round that can be saved: Tuesdays from Tuesday 19 January 2027. */
function round(overrides: Partial<CourseFormValues>): CourseFormValues {
  const blank = blankCourseFormValues("round");
  return {
    ...blank,
    prices: blank.prices.map((price, index) => (index === 0 ? "960" : price)),
    startDate: "2027-01-19",
    summarySv: "Sex veckor.",
    titleSv: "Mammaträning vår",
    ...overrides,
  };
}

test("a new course is a draft at the default venue: six weeks of Tuesdays at ten", () => {
  const blank = blankCourseFormValues("round");

  expect(blank).toMatchObject({
    format: "round",
    status: "draft",
    venueId: null,
    weeks: "6",
  });
  expect(blank.sessions).toMatchObject([{ endTime: "11:00", startTime: "10:00", weekday: 2 }]);
  expect(blankCourseFormValues("single").format).toBe("single");
});

test("an existing course comes back out of the form as it went in", () => {
  const { id: _id, slug: _slug, ...fields } = SPRING;
  const values = courseFormValues(SPRING);

  expect(courseFormIssues(values)).toEqual([]);
  expect(courseInput(values)).toStrictEqual({
    ...fields,
    sessions: SPRING.sessions.map((session) => ({
      endTime: session.endTime,
      id: session.id,
      note: session.note,
      startTime: session.startTime,
      weekday: session.weekday,
    })),
  });
});

test("English left empty repeats the Swedish, and shows as empty again when edited", () => {
  const saved = courseInput(
    round({ sessions: [{ ...round({}).sessions[0]!, noteSv: "Bara mammor" }] }),
  );

  expect(saved.title).toEqual({ en: "Mammaträning vår", sv: "Mammaträning vår" });
  expect(saved.summary.en).toBe("Sex veckor.");
  expect(saved.sessions[0]?.note).toEqual({ en: "Bara mammor", sv: "Bara mammor" });
  expect(courseProblems({ ...saved, slug: "x" })).toEqual([]);

  const edited = courseFormValues({ ...saved, slug: "x" });
  expect(edited.venueId).toBeNull();
  expect([edited.titleEn, edited.summaryEn, edited.sessions[0]?.noteEn]).toEqual(["", "", ""]);
});

test("a single class is one week on the weekday of its date, with one price", () => {
  const blank = blankCourseFormValues("single");
  const single: CourseFormValues = {
    ...blank,
    prices: blank.prices.map((_price, index) => (index === 0 ? "150" : "999")),
    // Left over from when it was a round: a second day, and a first one on the wrong weekday.
    sessions: [...blank.sessions, ...blank.sessions],
    // A Wednesday, while the row still says Tuesday.
    startDate: "2026-12-30",
    summarySv: "En timme.",
    titleSv: "Mellandagspass",
    weeks: "",
  };

  expect(courseFormIssues(single)).toEqual([]);
  const saved = courseInput(single);
  expect(saved.weeks).toBe(1);
  expect(saved.sessions).toHaveLength(1);
  expect(saved.sessions[0]?.weekday).toBe(3);
  expect(saved.prices).toEqual([{ amountSek: 150, sessionsPerWeek: 1 }]);
  // Edited again, it is still a single class.
  expect(courseFormValues({ ...saved, slug: "x" }).format).toBe("single");
});

test("prices are kept for the day counts the class days allow, and one is required", () => {
  const twoDays = round({
    prices: round({}).prices.map((price, index) => ["960", "", "2400"][index] ?? price),
    sessions: [round({}).sessions[0]!, { ...round({}).sessions[0]!, id: "thu", weekday: 4 }],
  });

  // Only "one day a week" has a price: fine. The third price is for a count two days can't make.
  expect(courseFormIssues(twoDays)).toEqual([]);
  expect(courseInput(twoDays).prices).toEqual([{ amountSek: 960, sessionsPerWeek: 1 }]);
  expect(courseFormIssues(round({ prices: round({}).prices.map(() => "") }))).toEqual([
    { message: m.admin_validation_price_missing(), path: "prices.0" },
  ]);
  expect(paths(round({ prices: round({}).prices.map(() => "nio") }))).toEqual(["prices.0"]);
});

test("every problem is named on its own input, in the order of the form", () => {
  const blank = blankCourseFormValues("round");
  const broken: CourseFormValues = {
    ...blank,
    sessions: [
      { ...blank.sessions[0]!, endTime: "09:00", noteEn: "Mums only", startTime: "10:00" },
      { ...blank.sessions[0]!, endTime: "", id: "b", startTime: "25:00" },
    ],
    spotsPerSession: "0",
    startDate: "2027-02-30",
    weeks: "0",
  };

  expect(paths(broken)).toEqual([
    "titleSv",
    "summarySv",
    "startDate",
    "weeks",
    "sessions.0.endTime",
    "sessions.0.noteSv",
    "sessions.1.startTime",
    "sessions.1.endTime",
    "spotsPerSession",
    "prices.0",
  ]);
  expect(paths(round({ spotsPerSession: "8" }))).toEqual([]);
  expect(courseInput(round({ spotsPerSession: "8" })).spotsPerSession).toBe(8);
  expect(courseInput(round({})).spotsPerSession).toBeNull();
});

test("a round must start on one of its class days, and the fix is the next such day", () => {
  // Wednesday 20 January 2027, with classes on Tuesdays.
  const wednesday = round({ startDate: "2027-01-20" });

  expect(startDayMismatch(wednesday)).toEqual({ nextStartDate: "2027-01-26", startWeekday: 3 });
  expect(courseFormIssues(wednesday)).toEqual([
    { message: m.admin_validation_start_day(), path: "startDate" },
  ]);
  expect(startDayMismatch(round({}))).toBeNull();
  expect(startDayMismatch(round({ startDate: "" }))).toBeNull();
  // A single class's date is its day.
  expect(startDayMismatch({ ...wednesday, format: "single" })).toBeNull();
});

test("dates know their weekday, and the first date on a set of weekdays", () => {
  expect(weekdayOfDate("2027-01-19")).toBe(2);
  expect(weekdayOfDate("2027-01-24")).toBe(7);
  expect(weekdayOfDate("2027-02-30")).toBeNull();
  expect(firstDateOn("2027-01-19", [2, 4])).toBe("2027-01-19");
  expect(firstDateOn("2027-01-20", [2, 4])).toBe("2027-01-21");
  expect(firstDateOn("2027-01-29", [2])).toBe("2027-02-02");
  expect(firstDateOn("2027-01-20", [])).toBe("2027-01-20");
});

test("the end time follows the start, keeping the class as long as it was", () => {
  expect(endTimeFollowing({ endTime: "11:15", newStartTime: "18:00", startTime: "10:00" })).toBe(
    "19:15",
  );
  expect(endTimeFollowing({ endTime: "11:00", newStartTime: "09:30", startTime: "10:00" })).toBe(
    "10:30",
  );
  // Past midnight, not a time yet, or an end that wasn't after the start: left alone.
  expect(
    endTimeFollowing({ endTime: "11:00", newStartTime: "23:30", startTime: "10:00" }),
  ).toBeNull();
  expect(endTimeFollowing({ endTime: "11:00", newStartTime: "", startTime: "10:00" })).toBeNull();
  expect(
    endTimeFollowing({ endTime: "09:00", newStartTime: "12:00", startTime: "10:00" }),
  ).toBeNull();
});

test("a copy is the next round: the same course as a draft, with the start left to pick", () => {
  const copy = copiedCourseFormValues({ ...SPRING, status: "closed" });

  expect(copy).toMatchObject({ startDate: "", status: "draft", titleSv: "Mammaträning vår" });
  expect(copy.sessions.map((session) => session.weekday)).toEqual([2, 4]);
  // Its days are its own: bookings of the old round point at the old ids.
  expect(copy.sessions.map((session) => session.id)).not.toEqual(["tue", "thu"]);
});

test("the preview is the course as visitors see it open and unbooked, once it has a date", () => {
  expect(previewCourse(round({ startDate: "" }), [GYM])).toBeNull();
  expect(
    previewCourse(round({ spotsPerSession: "8", status: "draft", weeks: "" }), [GYM]),
  ).toMatchObject({
    sessions: [{ spotsLeft: 8, weekday: 2 }],
    status: "open",
    title: { sv: "Mammaträning vår" },
    venue: { address: "Barkgatan 9", city: "Malmö", name: "Malmö Muay Thai" },
    weeks: 1,
  });
  expect(previewCourse(round({ venueId: PARK._id }), [GYM, PARK])?.venue.name).toBe(
    "Pildammsparken",
  );
  // No venue yet: nothing to preview.
  expect(previewCourse(round({}), [])).toBeNull();
});

test("the form's venue is the one it names, else the default", () => {
  expect(chosenVenue(PARK._id, [GYM, PARK])).toBe(PARK);
  expect(chosenVenue(null, [PARK, GYM])).toBe(GYM);
  // A venue deleted meanwhile reads as the default.
  expect(chosenVenue(venueId("venue-gone"), [GYM, PARK])).toBe(GYM);
  expect(chosenVenue(null, [])).toBeNull();
});

test("the test data is a course, a booking and a seller that are made up and valid", () => {
  // Wednesday 16 December 2026: three weeks on is 6 January, and the first Tuesday after is the 12th.
  const course = testCourseFormValues(Date.parse("2026-12-16T12:00:00.000Z"));

  expect(course.startDate).toBe("2027-01-12");
  expect(courseFormIssues(course)).toEqual([]);
  expect(courseProblems({ ...courseInput(course), slug: "x" })).toEqual([]);
  expect(testBooking(7).email).toBe("test.testsson.7@example.com");
  // The participant is an adult of a believable age, not someone born in 1890.
  const today = "2026-12-16";
  const digits = normalizePersonalNumber({ input: testBooking(7).personalNumber, today });
  const age = Number(today.slice(0, 4)) - Number(digits?.slice(0, 4));
  expect(age).toBeGreaterThanOrEqual(18);
  expect(age).toBeLessThanOrEqual(80);
  expect(TEST_SELLER.organisationNumber).toBe("000000-0000");
});
