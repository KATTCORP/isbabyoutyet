import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { CourseSession, PublicCourse } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import {
  calendarQuery,
  firstSessionDate,
  googleCalendarResponse,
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

test("a Google Calendar link adds one session day, weekly for the whole course, in Malmö time", () => {
  const thursday: CourseSession | undefined = MAMMA.sessions[1];
  if (!thursday) {
    throw new Error("expected a Thursday session");
  }
  const url = new URL(
    googleCalendarSessionUrl(MAMMA, {
      locale: "en",
      session: thursday,
      siteUrl: "https://example.test",
    }),
  );

  expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    action: "TEMPLATE",
    ctz: "Europe/Stockholm",
    dates: "20270121T100000/20270121T110000",
    details:
      "Six weeks of muay thai basics, strength and conditioning, with room for life with a baby exactly as it is. Babies are always welcome! 💕\n\nDads who've trained with us before are welcome too\n\nhttps://example.test/book/placeholder-mamma-spring",
    location: "Malmö Muay Thai, Barkgatan 9, Malmö",
    recur: "RRULE:FREQ=WEEKLY;COUNT=6",
    text: "Postnatal training, spring – Strong by Sofie",
  });
});

test("a single class is one plain event: no weekly repeat", () => {
  const single: PublicCourse = { ...MAMMA, sessions: MAMMA.sessions.slice(0, 1), weeks: 1 };
  const session = single.sessions[0];
  if (!session) {
    throw new Error("expected a session");
  }
  const url = new URL(
    googleCalendarSessionUrl(single, { locale: "sv", session, siteUrl: "https://example.test" }),
  );

  expect(url.searchParams.has("recur")).toBe(false);
  expect(url.searchParams.get("dates")).toBe("20270119T100000/20270119T110000");
});

const SITE = "https://strongbysofie.se";

test("/calendar/<slug>/google/<session> redirects to Google with the day as the course has it now", () => {
  // Sofie moved Tuesdays to 18:00 at another gym after the email went out.
  const edited: PublicCourse = {
    ...MAMMA,
    sessions: MAMMA.sessions.map((session) =>
      session.id === "tue" ? { ...session, endTime: "19:15", startTime: "18:00" } : session,
    ),
    status: "full",
    venue: { address: "Storgatan 1", city: "Lund", name: "Lunds Muay Thai" },
  };
  const response = googleCalendarResponse(edited, {
    locale: "sv",
    sessionId: "tue",
    siteUrl: SITE,
  });

  expect(response.status).toBe(302);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.origin + location.pathname).toBe("https://calendar.google.com/calendar/render");
  expect(location.searchParams.get("dates")).toBe("20270119T180000/20270119T191500");
  expect(location.searchParams.get("ctz")).toBe("Europe/Stockholm");
  expect(location.searchParams.get("recur")).toBe("RRULE:FREQ=WEEKLY;COUNT=6");
  expect(location.searchParams.get("location")).toBe("Lunds Muay Thai, Storgatan 1, Lund");
  expect(location.searchParams.get("text")).toBe("Mammaträning vår – Strong by Sofie");
  expect(location.searchParams.get("details")).toContain(`${SITE}/`);
});

test("a closed course still redirects, in the language asked for", () => {
  const closed: PublicCourse = { ...MAMMA, status: "closed" };
  const response = googleCalendarResponse(closed, {
    locale: "en",
    sessionId: "thu",
    siteUrl: SITE,
  });

  expect(response.status).toBe(302);
  const location = new URL(response.headers.get("location") ?? "");
  expect(location.searchParams.get("dates")).toBe("20270121T100000/20270121T110000");
  expect(location.searchParams.get("text")).toBe("Postnatal training, spring – Strong by Sofie");
});

test("no public course with that slug, or no such day on it, is 404", async () => {
  for (const response of [
    googleCalendarResponse(null, { locale: "sv", sessionId: "tue", siteUrl: SITE }),
    googleCalendarResponse(MAMMA, { locale: "sv", sessionId: "sat", siteUrl: SITE }),
  ]) {
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(await response.text()).toBe("Not found");
  }
});

test("a calendar route reads ?lang= (else the visitor's language) and ?sessions= (else every day)", () => {
  const url = "https://strongbysofie.se/calendar/mamma.ics";
  expect(calendarQuery(new Request(`${url}?sessions=thu,tue&lang=en`), "sv")).toEqual({
    locale: "en",
    sessionIds: ["thu", "tue"],
  });
  expect(calendarQuery(new Request(`${url}?lang=de`), "sv")).toEqual({
    locale: "sv",
    sessionIds: null,
  });
});
