import { expect, test } from "vitest";
import {
  SLUG_PATTERN,
  courseSlug,
  hasEnded,
  lastSessionDate,
  pastCourseProblems,
} from "./courseRules";
import type { CourseDates, PastCourseInput } from "./courseRules";

function slugOf(sv: string, startDate = "2027-01-19") {
  return courseSlug({ startDate, title: { en: "", sv } });
}

test("a course's address is its Swedish title without accents, and the year it starts", () => {
  expect(slugOf("Mammaträning vår")).toBe("mammatraning-var-2027");
  expect(slugOf("Tjejpasset höst", "2027-09-05")).toBe("tjejpasset-host-2027");
  expect(slugOf("  Thaiboxning & styrka: nybörjare!  ")).toBe("thaiboxning-styrka-nyborjare-2027");
  expect(slugOf("Café-pass É")).toBe("cafe-pass-e-2027");
});

test("the year isn't added to a title that already names it", () => {
  expect(slugOf("Mellandagspass 2026", "2026-12-29")).toBe("mellandagspass-2026");
});

test("a title with nothing to keep, or a start that isn't a date yet, still gives a valid address", () => {
  expect(slugOf("💕")).toBe("2027");
  expect(slugOf("💕", "")).toBe("kurs");
  expect(slugOf("Mammaträning", "snart")).toBe("mammatraning");
  for (const slug of [slugOf("💕"), slugOf("💕", ""), slugOf("Mammaträning vår")]) {
    expect(slug).toMatch(SLUG_PATTERN);
  }
});

/** Six weeks of Tuesdays and Thursdays from Tuesday 15 September 2026. */
const AUTUMN_ROUND: CourseDates = {
  sessions: [
    { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
    { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
  ],
  startDate: "2026-09-15",
  weeks: 6,
};

test("a course's last class is its latest day in its last week", () => {
  expect(lastSessionDate(AUTUMN_ROUND)).toBe("2026-10-22");
  const single: CourseDates = {
    ...AUTUMN_ROUND,
    sessions: AUTUMN_ROUND.sessions.slice(0, 1),
    weeks: 1,
  };
  expect(lastSessionDate(single)).toBe("2026-09-15");
});

test("a course without a date, a length or a day has no last class, and isn't over", () => {
  expect(lastSessionDate({ ...AUTUMN_ROUND, startDate: "snart" })).toBeNull();
  expect(lastSessionDate({ ...AUTUMN_ROUND, weeks: 0 })).toBeNull();
  expect(lastSessionDate({ ...AUTUMN_ROUND, sessions: [] })).toBeNull();
  expect(hasEnded({ course: { ...AUTUMN_ROUND, sessions: [] }, today: "2030-01-01" })).toBe(false);
});

test("a course is over once the day of its last class has passed", () => {
  expect(hasEnded({ course: AUTUMN_ROUND, today: "2026-10-22" })).toBe(false);
  expect(hasEnded({ course: AUTUMN_ROUND, today: "2026-10-23" })).toBe(true);
});

test("a course that is over may only be saved as closed; a running one may stay open", () => {
  const over = (status: PastCourseInput["course"]["status"]): PastCourseInput => ({
    course: { ...AUTUMN_ROUND, status },
    today: "2026-12-16",
  });
  expect(pastCourseProblems(over("closed"))).toEqual([]);
  for (const status of ["draft", "open", "full"] as const) {
    expect(pastCourseProblems(over(status))).toEqual(["PAST_COURSE_NOT_CLOSED"]);
  }
  const running: PastCourseInput = {
    course: { ...AUTUMN_ROUND, status: "open" },
    today: "2026-10-01",
  };
  expect(pastCourseProblems(running)).toEqual([]);
});
