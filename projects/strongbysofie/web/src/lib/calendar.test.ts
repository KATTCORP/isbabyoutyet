import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { CourseSession, PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import {
  courseCalendarPath,
  firstSessionDate,
  googleCalendarSessionUrl,
  localDateTime,
} from "@/lib/calendar";

function mamma(): PublicCourse {
  const course = PLACEHOLDER_COURSES.find(
    (candidate) => candidate.slug === "mammatraning-var-2027",
  );
  if (!course) {
    throw new Error("expected the spring mammaträning placeholder");
  }
  return course;
}

const MAMMA = mamma();

test("a session day first meets on the first matching weekday on or after the start date", () => {
  // 19 January 2027 is a Tuesday.
  expect(firstSessionDate("2027-01-19", 2)).toBe("2027-01-19");
  expect(firstSessionDate("2027-01-19", 4)).toBe("2027-01-21");
  expect(firstSessionDate("2027-01-19", 7)).toBe("2027-01-24");
  expect(firstSessionDate("2027-01-19", 1)).toBe("2027-01-25");
  // Across a month, a year and a leap day.
  expect(firstSessionDate("2026-12-31", 1)).toBe("2027-01-04");
  expect(firstSessionDate("2028-02-28", 3)).toBe("2028-03-01");
  // Around the switch to summer time (Sunday 28 March 2027).
  expect(firstSessionDate("2027-03-27", 1)).toBe("2027-03-29");
});

test("local date-times are floating basic-format times", () => {
  expect(localDateTime("2027-01-19", "09:05")).toBe("20270119T090500");
});

test("the calendar file lives at /calendar/<slug>.ics", () => {
  expect(courseCalendarPath(MAMMA)).toBe("/calendar/mammatraning-var-2027.ics");
});

test("a Google Calendar link adds one session day, weekly for the whole course, in Malmö time", () => {
  const thursday: CourseSession | undefined = MAMMA.sessions[1];
  if (!thursday) {
    throw new Error("expected a Thursday session");
  }
  const url = new URL(googleCalendarSessionUrl(MAMMA, { locale: "en", session: thursday }));

  expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    action: "TEMPLATE",
    ctz: "Europe/Stockholm",
    dates: "20270121T100000/20270121T110000",
    details:
      "Six weeks of muay thai basics, strength and conditioning, with room for life with a baby exactly as it is. Babies are always welcome! 💕\n\nDads who've trained with us before are welcome too\n\nhttps://example.test/",
    location: "Malmö Muay Thai, Barkgatan 9, Malmö",
    recur: "RRULE:FREQ=WEEKLY;COUNT=6",
    text: "Postnatal training, spring – Strong by Sofie",
  });
});
