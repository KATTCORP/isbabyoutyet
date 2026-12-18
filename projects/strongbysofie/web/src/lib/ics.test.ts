import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import ICAL from "ical.js";
import { expect, test } from "vitest";

import { courseIcs, courseIcsResponse, escapeText, foldLine } from "@/lib/ics";
import type { CourseIcsOptions } from "@/lib/ics";

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`no placeholder ${slug}`);
  }
  return course;
}

const MAMMA = placeholder("mammatraning-var-2027");

function options(course: PublicCourse): CourseIcsOptions {
  return {
    course,
    locale: "sv",
    now: new Date("2026-12-15T09:30:12.345Z"),
    sessionIds: null,
    siteUrl: "https://strongbysofie.se",
  };
}

/** RFC 5545 §3.1 unfolding: a CRLF followed by one space joins two lines. */
function unfold(ics: string) {
  return ics.replaceAll("\r\n ", "").split("\r\n").slice(0, -1);
}

/** The content lines of each VEVENT, by property name (parameters dropped). */
function events(ics: string) {
  const found: Array<Map<string, string>> = [];
  let current: Map<string, string> | null = null;
  for (const line of unfold(ics)) {
    if (line === "BEGIN:VEVENT") {
      current = new Map();
    } else if (line === "END:VEVENT" && current) {
      found.push(current);
      current = null;
    } else if (current) {
      const colon = line.indexOf(":");
      current.set(line.slice(0, colon), line.slice(colon + 1));
    }
  }
  return found;
}

test("a course becomes one weekly event per session day, from its first meeting", () => {
  const ics = courseIcs(options(MAMMA));

  expect(events(ics)).toEqual([
    new Map([
      ["UID", "placeholder-mamma-spring-tue@strongbysofie"],
      ["DTSTAMP", "20261215T093012Z"],
      ["DTSTART;TZID=Europe/Stockholm", "20270119T100000"],
      ["DTEND;TZID=Europe/Stockholm", "20270119T110000"],
      ["RRULE", "FREQ=WEEKLY;COUNT=6"],
      ["SUMMARY", "Mammaträning vår – Strong by Sofie"],
      ["LOCATION", String.raw`Malmö Muay Thai\, Barkgatan 9\, Malmö`],
      [
        "DESCRIPTION",
        String.raw`Sex veckor med grunderna i thaiboxning\, styrka och kondition\, med plats för livet med bebis precis som det är. Bebisar är alltid välkomna! 💕\n\nBara mammor\n\nhttps://strongbysofie.se/book/placeholder-mamma-spring`,
      ],
      ["URL", "https://strongbysofie.se/book/placeholder-mamma-spring"],
    ]),
    new Map([
      ["UID", "placeholder-mamma-spring-thu@strongbysofie"],
      ["DTSTAMP", "20261215T093012Z"],
      // Starts on a Tuesday, so the first Thursday is two days later.
      ["DTSTART;TZID=Europe/Stockholm", "20270121T100000"],
      ["DTEND;TZID=Europe/Stockholm", "20270121T110000"],
      ["RRULE", "FREQ=WEEKLY;COUNT=6"],
      ["SUMMARY", "Mammaträning vår – Strong by Sofie"],
      ["LOCATION", String.raw`Malmö Muay Thai\, Barkgatan 9\, Malmö`],
      [
        "DESCRIPTION",
        String.raw`Sex veckor med grunderna i thaiboxning\, styrka och kondition\, med plats för livet med bebis precis som det är. Bebisar är alltid välkomna! 💕\n\nPappor som varit med tidigare är också välkomna\n\nhttps://strongbysofie.se/book/placeholder-mamma-spring`,
      ],
      ["URL", "https://strongbysofie.se/book/placeholder-mamma-spring"],
    ]),
  ]);
});

test("a session day without a note leaves it out of the description", () => {
  const winter = placeholder("mammatraning-host-2026");

  const thursday = events(courseIcs(options(winter)))[1];

  expect(thursday?.get("DESCRIPTION")).toBe(
    String.raw`Årets sista omgång! Fullbokad\, men hör av dig så sätter jag upp dig till nästa gång. 💛\n\nhttps://strongbysofie.se/book/placeholder-mamma-winter`,
  );
});

test("the calendar is a published Gregorian VCALENDAR named after the course, in the visitor's language", () => {
  const lines = unfold(courseIcs({ ...options(MAMMA), locale: "en" }));

  expect(lines.slice(0, 7)).toEqual([
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Strong by Sofie//Courses//SV",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    String.raw`X-WR-CALNAME:Postnatal training\, spring`,
    "X-WR-TIMEZONE:Europe/Stockholm",
  ]);
  expect(lines.at(-1)).toBe("END:VCALENDAR");
  expect(lines).toContain(String.raw`SUMMARY:Postnatal training\, spring – Strong by Sofie`);
  for (const component of ["VCALENDAR", "VTIMEZONE", "DAYLIGHT", "STANDARD", "VEVENT"]) {
    expect(lines.filter((line) => line === `BEGIN:${component}`).length).toBe(
      lines.filter((line) => line === `END:${component}`).length,
    );
  }
});

test("times stay Malmö wall-clock times across the switch to summer time", () => {
  // Tuesdays from 23 March 2027; clocks go forward on Sunday 28 March.
  const spring: PublicCourse = { ...MAMMA, startDate: "2027-03-23" };
  const lines = unfold(courseIcs(options(spring)));

  expect(events(courseIcs(options(spring)))[0]?.get("DTSTART;TZID=Europe/Stockholm")).toBe(
    "20270323T100000",
  );
  // Every event time is local to the zone the file defines, never UTC, so
  // calendars keep 10:00 after the switch.
  const times = lines.filter(
    (line) => /^DT(START|END)/.test(line) && !line.startsWith("DTSTART:1970"),
  );
  expect(times.length).toBe(4);
  for (const line of times) {
    expect(line).toMatch(/^DT(START|END);TZID=Europe\/Stockholm:\d{8}T\d{6}$/);
  }
  const zone = lines.slice(lines.indexOf("BEGIN:VTIMEZONE"), lines.indexOf("END:VTIMEZONE") + 1);
  expect(zone).toEqual([
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Stockholm",
    "X-LIC-LOCATION:Europe/Stockholm",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
  ]);
});

test("every line ends in CRLF and is at most 75 octets", () => {
  const ics = courseIcs(options(MAMMA));
  const encoder = new TextEncoder();

  expect(ics.endsWith("\r\n")).toBe(true);
  expect(ics.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
  const physical = ics.split("\r\n").slice(0, -1);
  expect(physical.some((line) => line.startsWith(" "))).toBe(true);
  for (const line of physical) {
    expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
  }
});

test("escapes backslashes, semicolons, commas and newlines in text", () => {
  expect(escapeText("a\\b;c,d\ne\r\nf")).toBe(String.raw`a\\b\;c\,d\ne\nf`);
});

test("folds by octets without splitting a multi-byte character", () => {
  const line = `DESCRIPTION:${"åäö💕".repeat(20)}`;
  const folded = foldLine(line);
  const encoder = new TextEncoder();

  const parts = folded.split("\r\n");
  expect(parts.length).toBeGreaterThan(1);
  for (const [index, part] of parts.entries()) {
    expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    expect(part.includes("�")).toBe(false);
    expect(part.startsWith(" ")).toBe(index > 0);
  }
  expect(folded.replaceAll("\r\n ", "")).toBe(line);
  expect(foldLine("SHORT:line")).toBe("SHORT:line");
});

test("answers a known course as a calendar shown inline, and 404 for an unknown slug", async () => {
  const opts = options(MAMMA);
  const found = courseIcsResponse(MAMMA, {
    locale: opts.locale,
    now: opts.now,
    sessionIds: null,
    siteUrl: opts.siteUrl,
  });

  expect(found.status).toBe(200);
  expect(found.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
  expect(found.headers.get("content-disposition")).toBe(
    'inline; filename="mammatraning-var-2027.ics"',
  );
  expect(found.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(await found.text()).toBe(courseIcs(opts));

  const missing = courseIcsResponse(null, {
    locale: "sv",
    now: opts.now,
    sessionIds: null,
    siteUrl: opts.siteUrl,
  });
  expect(missing.status).toBe(404);
  expect(missing.headers.get("x-robots-tag")).toBe("noindex, nofollow");
});

test("a booking's file has only the days it booked, in its order; a removed day is left out, and only none left is 404", async () => {
  const opts = options(MAMMA);
  const thursday = courseIcsResponse(MAMMA, { ...opts, sessionIds: ["thu"] });
  const thursdayEvents = events(await thursday.text());
  expect(thursdayEvents.map((event) => event.get("UID"))).toEqual([
    "placeholder-mamma-spring-thu@strongbysofie",
  ]);
  expect(thursdayEvents[0]?.get("DTSTART;TZID=Europe/Stockholm")).toBe("20270121T100000");

  const both = events(courseIcs({ ...opts, sessionIds: ["thu", "tue"] }));
  expect(both.map((event) => event.get("UID"))).toEqual([
    "placeholder-mamma-spring-thu@strongbysofie",
    "placeholder-mamma-spring-tue@strongbysofie",
  ]);

  // Sofie removed a booked day: the subscription keeps working for the other one.
  const removed = courseIcsResponse(MAMMA, { ...opts, sessionIds: ["sat", "tue"] });
  expect(removed.status).toBe(200);
  expect(events(await removed.text()).map((event) => event.get("UID"))).toEqual([
    "placeholder-mamma-spring-tue@strongbysofie",
  ]);

  const none = courseIcsResponse(MAMMA, { ...opts, sessionIds: ["sat", "sun"] });
  expect(none.status).toBe(404);
});

test("a single class's event has no RRULE", () => {
  const single: PublicCourse = { ...MAMMA, sessions: MAMMA.sessions.slice(0, 1), weeks: 1 };
  const ics = courseIcs(options(single));

  expect(events(ics)).toHaveLength(1);
  expect(events(ics)[0]?.has("RRULE")).toBe(false);
});

/** The spring mammaträning with its third Tuesday (2 February 2027) cancelled. */
const CANCELLED: PublicCourse = {
  ...MAMMA,
  cancelledClasses: [
    {
      cancelledAt: Date.parse("2026-12-17T11:00:00Z"),
      date: "2027-02-02",
      reason: "Jag är sjuk 🤒",
      sessionId: "tue",
    },
  ],
};

test("a cancelled class stays in the series as its own event, titled so, with the reason, never STATUS:CANCELLED", () => {
  const ics = courseIcs(options(CANCELLED));
  const found = events(ics);

  // Tuesdays, the cancelled Tuesday, then Thursdays: the same UID as its series.
  expect(found.map((event) => event.get("UID"))).toEqual([
    "placeholder-mamma-spring-tue@strongbysofie",
    "placeholder-mamma-spring-tue@strongbysofie",
    "placeholder-mamma-spring-thu@strongbysofie",
  ]);
  const cancelled = found[1];
  expect(cancelled?.get("RECURRENCE-ID;TZID=Europe/Stockholm")).toBe("20270202T100000");
  expect(cancelled?.get("DTSTART;TZID=Europe/Stockholm")).toBe("20270202T100000");
  expect(cancelled?.get("DTEND;TZID=Europe/Stockholm")).toBe("20270202T110000");
  expect(cancelled?.get("SUMMARY")).toBe("❌ Inställt: Mammaträning vår – Strong by Sofie");
  expect(cancelled?.get("DESCRIPTION")).toMatch(/^Passet är inställt: Jag är sjuk 🤒\\n\\n/);
  // Changed, so a calendar that has it takes the change; no longer busy time.
  expect(cancelled?.get("SEQUENCE")).toBe("1");
  expect(cancelled?.get("LAST-MODIFIED")).toBe("20261217T110000Z");
  expect(cancelled?.get("TRANSP")).toBe("TRANSPARENT");
  expect(cancelled?.has("RRULE")).toBe(false);
  // Google takes STATUS:CANCELLED as "delete", and the reason with it.
  expect(ics).not.toContain("STATUS:");
  // The series itself is as it was.
  expect(found[0]?.get("SUMMARY")).toBe("Mammaträning vår – Strong by Sofie");
  expect(found[0]?.has("SEQUENCE")).toBe(false);
});

test("a calendar app reads the cancelled class as that week's Tuesday of the series", () => {
  const calendar = new ICAL.Component(ICAL.parse(courseIcs(options(CANCELLED))));
  const zone = calendar.getFirstSubcomponent("vtimezone");
  if (zone) {
    ICAL.TimezoneService.register(zone);
  }
  const [series, ...exceptions] = calendar
    .getAllSubcomponents("vevent")
    .filter(
      (event) =>
        event.getFirstPropertyValue("uid") === "placeholder-mamma-spring-tue@strongbysofie",
    )
    .map((event) => new ICAL.Event(event));
  for (const exception of exceptions) {
    series?.relateException(exception);
  }
  const iterator = series?.iterator();
  const titles: Array<string> = [];
  for (let next = iterator?.next(); next; next = iterator?.next()) {
    titles.push(series?.getOccurrenceDetails(next).item.summary ?? "");
  }
  expect(titles).toEqual([
    "Mammaträning vår – Strong by Sofie",
    "Mammaträning vår – Strong by Sofie",
    "❌ Inställt: Mammaträning vår – Strong by Sofie",
    "Mammaträning vår – Strong by Sofie",
    "Mammaträning vår – Strong by Sofie",
    "Mammaträning vår – Strong by Sofie",
  ]);
});

test("a booking's file has a cancelled class only when it has that day", () => {
  const thursdays = events(courseIcs({ ...options(CANCELLED), sessionIds: ["thu"] }));
  expect(thursdays).toHaveLength(1);
  expect(thursdays[0]?.has("RECURRENCE-ID;TZID=Europe/Stockholm")).toBe(false);

  const tuesdays = events(courseIcs({ ...options(CANCELLED), locale: "en", sessionIds: ["tue"] }));
  expect(tuesdays.map((event) => event.get("SUMMARY"))).toEqual([
    String.raw`Postnatal training\, spring – Strong by Sofie`,
    String.raw`❌ Cancelled: Postnatal training\, spring – Strong by Sofie`,
  ]);
});

test("a cancelled single class is its one event, changed", () => {
  const single: PublicCourse = {
    ...MAMMA,
    cancelledClasses: [{ ...CANCELLED.cancelledClasses[0]!, date: "2027-01-19" }],
    sessions: MAMMA.sessions.slice(0, 1),
    weeks: 1,
  };
  const [event, ...others] = events(courseIcs(options(single)));

  expect(others).toEqual([]);
  expect(event?.get("SUMMARY")).toBe("❌ Inställt: Mammaträning vår – Strong by Sofie");
  expect(event?.get("SEQUENCE")).toBe("1");
  expect(event?.has("RECURRENCE-ID;TZID=Europe/Stockholm")).toBe(false);
});

test("the file asks a calendar that subscribes to it to fetch it again every hour", () => {
  const lines = unfold(courseIcs(options(MAMMA)));
  expect(lines).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT1H");
  expect(lines).toContain("X-PUBLISHED-TTL:PT1H");
});
