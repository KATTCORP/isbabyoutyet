import { expect, test } from "vitest";
import { classDates, firstSessionDate } from "./courses";

test("a session day first meets on the first matching weekday on or after the start date", () => {
  // 19 January 2027 is a Tuesday.
  expect(firstSessionDate({ startDate: "2027-01-19", weekday: 2 })).toBe("2027-01-19");
  expect(firstSessionDate({ startDate: "2027-01-19", weekday: 4 })).toBe("2027-01-21");
  expect(firstSessionDate({ startDate: "2027-01-19", weekday: 7 })).toBe("2027-01-24");
  expect(firstSessionDate({ startDate: "2027-01-19", weekday: 1 })).toBe("2027-01-25");
  // Across a month, a year and a leap day.
  expect(firstSessionDate({ startDate: "2026-12-31", weekday: 1 })).toBe("2027-01-04");
  expect(firstSessionDate({ startDate: "2028-02-28", weekday: 3 })).toBe("2028-03-01");
  // Around the switch to summer time (Sunday 28 March 2027).
  expect(firstSessionDate({ startDate: "2027-03-27", weekday: 1 })).toBe("2027-03-29");
});

test("a session day's classes are its first meeting and each week after, for the course's weeks", () => {
  expect(classDates({ startDate: "2027-01-19", weekday: 4, weeks: 3 })).toEqual([
    "2027-01-21",
    "2027-01-28",
    "2027-02-04",
  ]);
  // Across the switch to summer time, and a single class's one date.
  expect(classDates({ startDate: "2027-03-22", weekday: 1, weeks: 2 })).toEqual([
    "2027-03-22",
    "2027-03-29",
  ]);
  expect(classDates({ startDate: "2026-12-29", weekday: 2, weeks: 1 })).toEqual(["2026-12-29"]);
  expect(classDates({ startDate: "2026-12-29", weekday: 2, weeks: 0 })).toEqual([]);
});
