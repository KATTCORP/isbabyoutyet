import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { courseProblems } from "@strongbysofie/backend/src/courseRules";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import {
  blankCourseFormValues,
  copiedCourseFormValues,
  newCourseDraftKey,
  courseFormIssues,
  courseFormValues,
  courseInput,
  endTimeFollowing,
  firstDateOn,
  previewCourse,
  startDayMismatch,
  weekdayOfDate,
} from "@/lib/course-form";
import type { CourseFormValues } from "@/lib/course-form";
import { m } from "@/paraglide/messages";
import { TEST_SELLER, testBooking, testCourseFormValues } from "@/lib/test-data";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  return course;
}

/** Tuesdays and Thursdays from Tuesday 19 January 2027, with notes in both languages. */
const SPRING = placeholder("mammatraning-var-2027");

function paths(values: CourseFormValues) {
  return courseFormIssues(values).map((issue) => issue.path);
}

/** A round that can be saved: Tuesdays from Tuesday 19 January 2027. */
function round(overrides: Partial<CourseFormValues>): CourseFormValues {
  const blank = blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI });
  return {
    ...blank,
    prices: blank.prices.map((price, index) => (index === 0 ? "960" : price)),
    startDate: "2027-01-19",
    summarySv: "Sex veckor.",
    titleSv: "Mammaträning vår",
    ...overrides,
  };
}

test("a new course is a draft at Malmö Muay Thai: six weeks of Tuesdays at ten", () => {
  const blank = blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI });

  expect(blank).toMatchObject({
    format: "round",
    status: "draft",
    venueAddress: "Barkgatan 9",
    venueCity: "Malmö",
    venueName: "Malmö Muay Thai",
    weeks: "6",
  });
  expect(blank.sessions).toMatchObject([{ endTime: "11:00", startTime: "10:00", weekday: 2 }]);
  expect(blankCourseFormValues({ format: "single", venue: MALMO_MUAY_THAI }).format).toBe("single");
});

test("a new course starts at the venue it is given: the last added course's", () => {
  const blank = blankCourseFormValues({
    format: "round",
    venue: { address: "Gatan 1", city: "Lund", name: "Annan klubb" },
  });

  expect(blank).toMatchObject({
    venueAddress: "Gatan 1",
    venueCity: "Lund",
    venueName: "Annan klubb",
  });
});

test("an existing course comes back out of the form as it went in", () => {
  const { id: _id, priceVat: _priceVat, slug: _slug, ...fields } = SPRING;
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
  expect([edited.titleEn, edited.summaryEn, edited.sessions[0]?.noteEn]).toEqual(["", "", ""]);
});

test("a single class is one week on the weekday of its date, with one price", () => {
  const blank = blankCourseFormValues({ format: "single", venue: MALMO_MUAY_THAI });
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
  const blank = blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI });
  const broken: CourseFormValues = {
    ...blank,
    sessions: [
      { ...blank.sessions[0]!, endTime: "09:00", noteEn: "Mums only", startTime: "10:00" },
      { ...blank.sessions[0]!, endTime: "", id: "b", startTime: "25:00" },
    ],
    spotsPerSession: "0",
    startDate: "2027-02-30",
    venueCity: " ",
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
    "venueCity",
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
  expect(previewCourse(round({ startDate: "" }))).toBeNull();
  expect(previewCourse(round({ spotsPerSession: "8", status: "draft", weeks: "" }))).toMatchObject({
    sessions: [{ spotsLeft: 8, weekday: 2 }],
    status: "open",
    title: { sv: "Mammaträning vår" },
    weeks: 1,
  });
});

test("the test data is a course, a booking and a seller that are made up and valid", () => {
  // Wednesday 16 December 2026: three weeks on is 6 January, and the first Tuesday after is the 12th.
  const course = testCourseFormValues(Date.parse("2026-12-16T12:00:00.000Z"));

  expect(course.startDate).toBe("2027-01-12");
  expect(courseFormIssues(course)).toEqual([]);
  expect(courseProblems({ ...courseInput(course), slug: "x" })).toEqual([]);
  expect(testBooking(7).email).toBe("test.testsson.7@example.com");
  expect(TEST_SELLER.organisationNumber).toBe("000000-0000");
});

test("a new course's draft key follows where it started: blank, a single class, or a copy of one course", () => {
  expect(newCourseDraftKey({ copiedId: null, format: "round" })).toBe("course:new");
  expect(newCourseDraftKey({ copiedId: null, format: "single" })).toBe("course:new:single");
  expect(newCourseDraftKey({ copiedId: "abc123", format: "round" })).toBe("course:copy:abc123");
  expect(newCourseDraftKey({ copiedId: "abc123", format: "single" })).toBe("course:copy:abc123");
});
