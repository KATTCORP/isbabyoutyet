import { expect, test } from "vitest";
import {
  bookedSessions,
  bookingCalendarLinks,
  calendarFilePath,
  googleCalendarPath,
  parseCalendarLocale,
  parseSessionIds,
} from "./calendarLinks";

test("a course's calendar file, whole or only some days, in the visitor's language or a given one", () => {
  expect(calendarFilePath({ courseRef: "mamma-2027", locale: null, sessionIds: null })).toBe(
    "/calendar/mamma-2027.ics",
  );
  expect(
    calendarFilePath({ courseRef: "mamma-2027", locale: "en", sessionIds: ["thu", "tue"] }),
  ).toBe("/calendar/mamma-2027.ics?sessions=thu,tue&lang=en");
  // Ids and slugs are plain, but nothing in them can break the address.
  expect(calendarFilePath({ courseRef: "x/y", locale: null, sessionIds: ["a,b&c"] })).toBe(
    "/calendar/x%2Fy.ics?sessions=a%2Cb%26c",
  );
});

test("a session day's Google link goes through the site's own redirect", () => {
  expect(googleCalendarPath({ courseRef: "mamma-2027", locale: null, sessionId: "tue" })).toBe(
    "/calendar/mamma-2027/google/tue",
  );
  expect(googleCalendarPath({ courseRef: "mamma-2027", locale: "sv", sessionId: "a b" })).toBe(
    "/calendar/mamma-2027/google/a%20b?lang=sv",
  );
});

test("the query reads back: a known language or none, and the days asked for or all", () => {
  expect(parseCalendarLocale("en")).toBe("en");
  expect(parseCalendarLocale("sv")).toBe("sv");
  expect(parseCalendarLocale("de")).toBeNull();
  expect(parseCalendarLocale(null)).toBeNull();

  expect(parseSessionIds("thu, tue")).toEqual(["thu", "tue"]);
  expect(parseSessionIds(",,")).toBeNull();
  expect(parseSessionIds("")).toBeNull();
  expect(parseSessionIds(null)).toBeNull();
});

test("a booking's days are the course's, in the order chosen, without ones it no longer has", () => {
  const sessions = [
    { id: "tue", weekday: 2 },
    { id: "thu", weekday: 4 },
  ] as const;
  expect(bookedSessions(sessions, ["thu", "gone", "tue"])).toEqual([sessions[1], sessions[0]]);
});

test("an email's links are whole URLs for exactly the booked days, in the participant's language", () => {
  const two = bookingCalendarLinks(
    {
      courseRef: "mamma-2027",
      sessions: [
        { id: "thu", weekday: 4 },
        { id: "tue", weekday: 2 },
      ],
    },
    { locale: "sv", siteUrl: "https://strongbysofie.se/" },
  );
  expect(two).toEqual({
    google: [
      {
        day: "Torsdagar",
        url: "https://strongbysofie.se/calendar/mamma-2027/google/thu?lang=sv",
      },
      { day: "Tisdagar", url: "https://strongbysofie.se/calendar/mamma-2027/google/tue?lang=sv" },
    ],
    ics: "https://strongbysofie.se/calendar/mamma-2027.ics?sessions=thu,tue&lang=sv",
  });

  // One day booked: its link needs no day.
  const one = bookingCalendarLinks(
    { courseRef: "mamma-2027", sessions: [{ id: "tue", weekday: 2 }] },
    { locale: "en", siteUrl: "https://strongbysofie.se" },
  );
  expect(one.google).toEqual([
    { day: null, url: "https://strongbysofie.se/calendar/mamma-2027/google/tue?lang=en" },
  ]);
});
