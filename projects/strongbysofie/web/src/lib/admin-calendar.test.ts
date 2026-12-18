import { api } from "@strongbysofie/backend/convex/_generated/api";
import ICAL from "ical.js";
import { expect, test, vi } from "vitest";

import { adminCalendarIcs, adminCalendarLinks, adminCalendarRoute } from "@/lib/admin-calendar";
import type {
  AdminCalendarOptions,
  FeedCourse,
  MarkFeedVisited,
  ReadFeedCourses,
} from "@/lib/admin-calendar";
import { courseId } from "@/test/adminFixtures";

const SITE = "https://strongbysofie.se";
const TOKEN = "q7Jc0mVb3xZk_9-PfL2aWnE5sYtRu8Hd1GiOoKjMlNv";

/** Noting a fetch, where a test doesn't look at it. */
const noVisit: MarkFeedVisited = async () => null;

const VENUE = {
  address: "Barkgatan 9",
  city: "Malmö",
  name: "Malmö Muay Thai",
} as const satisfies FeedCourse["venue"];

/** Mammaträning on Tuesdays over the switch to summer time (Sunday 28 March 2027). */
const SPRING: FeedCourse = {
  cancelledClasses: [],
  id: courseId("course-spring"),
  sessions: [
    {
      booked: 4,
      endTime: "11:00",
      id: "tue",
      note: { en: "Mums only", sv: "Bara mammor" },
      startTime: "10:00",
      weekday: 2,
    },
  ],
  spotsPerSession: 8,
  startDate: "2027-03-15",
  status: "open",
  title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
  venue: VENUE,
  weeks: 3,
};

/** Sundays over the switch back to winter time (Sunday 31 October 2027), no limit. */
const AUTUMN: FeedCourse = {
  cancelledClasses: [],
  id: courseId("course-autumn"),
  sessions: [
    { booked: 11, endTime: "11:45", id: "sun", note: null, startTime: "10:30", weekday: 7 },
  ],
  spotsPerSession: null,
  startDate: "2027-10-24",
  status: "full",
  title: { en: "Women's muay thai; autumn", sv: "Tjejpasset, höst" },
  venue: VENUE,
  weeks: 2,
};

function options(overrides: Partial<AdminCalendarOptions>): AdminCalendarOptions {
  return {
    courses: [SPRING, AUTUMN],
    locale: "sv",
    now: new Date("2027-03-01T08:00:00.000Z"),
    siteUrl: SITE,
    ...overrides,
  };
}

/** A parsed feed: the calendar and its events. */
type Parsed = { calendar: ICAL.Component; events: Array<ICAL.Event> };

/** The file as a calendar app reads it, its own VTIMEZONE registered. */
function parsed(ics: string): Parsed {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  const zone = calendar.getFirstSubcomponent("vtimezone");
  if (zone) {
    ICAL.TimezoneService.register(zone);
  }
  return {
    calendar,
    events: calendar.getAllSubcomponents("vevent").map((event) => new ICAL.Event(event)),
  };
}

test("the feed is a valid calendar: CRLF, lines of at most 75 octets, asking for a refresh every 15 minutes", () => {
  const ics = adminCalendarIcs(options({}));
  expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  const encoder = new TextEncoder();
  for (const line of ics.split("\r\n")) {
    expect(line).not.toContain("\n");
    expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
  }
  const calendar = parsed(ics).calendar;
  expect(calendar.getFirstPropertyValue("version")).toBe("2.0");
  expect(calendar.getFirstPropertyValue("x-wr-calname")).toBe("Strong by Sofie: alla pass");
  expect(calendar.getFirstPropertyValue("refresh-interval")?.toString()).toBe("PT15M");
  expect(calendar.getFirstPropertyValue("x-published-ttl")).toBe("PT15M");
});

test("one event per class, with stable ids, counts in the title and the course's admin page", () => {
  const events = parsed(adminCalendarIcs(options({}))).events;

  expect(events.map((event) => event.uid)).toEqual([
    "course-spring-tue-20270316@strongbysofie-admin",
    "course-spring-tue-20270323@strongbysofie-admin",
    "course-spring-tue-20270330@strongbysofie-admin",
    "course-autumn-sun-20271024@strongbysofie-admin",
    "course-autumn-sun-20271031@strongbysofie-admin",
  ]);
  const spring = events[0];
  expect(spring?.summary).toBe("Mammaträning vår · 4/8 bokade");
  expect(spring?.location).toBe("Malmö Muay Thai, Barkgatan 9, Malmö");
  expect(spring?.description).toBe(
    [
      "4 av 8 platser bokade, 4 lediga.",
      "Bokningen är öppen.",
      "Bara mammor",
      `Siffrorna är från när kalendern senast hämtade dem. Admin visar läget just nu:\n${SITE}/admin/courses/course-spring`,
    ].join("\n\n"),
  );
  // Commas and semicolons in a title survive the escaping.
  expect(events[3]?.summary).toBe("Tjejpasset, höst · 11 bokade");
  expect(events[3]?.description).toContain("11 bokade. Kursen har inget tak för antal platser.");
  expect(events[3]?.description).toContain("Kursen är markerad som full.");
});

test("wall-clock times in Malmö stay put across both daylight-saving switches", () => {
  const events = parsed(adminCalendarIcs(options({}))).events;
  const utc = events.map((event) => [
    event.startDate.toJSDate().toISOString(),
    event.endDate.toJSDate().toISOString(),
  ]);

  expect(utc).toEqual([
    ["2027-03-16T09:00:00.000Z", "2027-03-16T10:00:00.000Z"],
    ["2027-03-23T09:00:00.000Z", "2027-03-23T10:00:00.000Z"],
    // Summer time from 28 March: 10:00 in Malmö is 08:00 UTC.
    ["2027-03-30T08:00:00.000Z", "2027-03-30T09:00:00.000Z"],
    ["2027-10-24T08:30:00.000Z", "2027-10-24T09:45:00.000Z"],
    // Winter time from 31 October 03:00.
    ["2027-10-31T09:30:00.000Z", "2027-10-31T10:45:00.000Z"],
  ]);
});

test("classes more than half a year back drop out", () => {
  const events = parsed(
    adminCalendarIcs(options({ now: new Date("2027-09-23T12:00:00Z") })),
  ).events;
  // 23 March is six months back to the day, so it stays; 16 March goes.
  expect(events.map((event) => event.uid)).toEqual([
    "course-spring-tue-20270323@strongbysofie-admin",
    "course-spring-tue-20270330@strongbysofie-admin",
    "course-autumn-sun-20271024@strongbysofie-admin",
    "course-autumn-sun-20271031@strongbysofie-admin",
  ]);
});

test("?lang=en answers the feed in English", async () => {
  const read = vi.fn<ReadFeedCourses>(async () => [SPRING]);
  const response = await adminCalendarRoute(
    { markVisited: noVisit, read },
    {
      now: new Date("2027-03-01T08:00:00Z"),
      request: new Request(`${SITE}/calendar/admin/${TOKEN}.ics?lang=en`),
      siteUrl: SITE,
      token: TOKEN,
    },
  );
  const events = parsed(await response.text()).events;
  expect(events[0]?.summary).toBe("Postnatal training, spring · 4/8 booked");
});

test("the route answers the feed for its token, privately cached and never indexed, and notes the fetch", async () => {
  const read = vi.fn<ReadFeedCourses>(async () => [SPRING, AUTUMN]);
  const markVisited = vi.fn<MarkFeedVisited>(async () => null);
  const response = await adminCalendarRoute(
    { markVisited, read },
    {
      now: new Date("2027-03-01T08:00:00Z"),
      request: new Request(`${SITE}/calendar/admin/${TOKEN}.ics`),
      siteUrl: SITE,
      token: TOKEN,
    },
  );

  expect(read).toHaveBeenCalledWith(api.calendarFeed.courses, { token: TOKEN });
  // The backend writes only the first one (`calendarFeed.markVisited`).
  expect(markVisited).toHaveBeenCalledWith(api.calendarFeed.markVisited, { token: TOKEN });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("private, max-age=300");
  expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  const ics = await response.text();
  expect(parsed(ics).events).toHaveLength(5);
  // Nothing about anyone: the feed is built from counts only.
  expect(ics).not.toMatch(/@example|personnummer|\b\d{8}-?\d{4}\b/i);
});

test("a wrong or replaced token, or one whose admin is an admin no longer, is not found, and notes nothing", async () => {
  const read = vi.fn<ReadFeedCourses>(async () => null);
  const markVisited = vi.fn<MarkFeedVisited>(async () => null);
  const response = await adminCalendarRoute(
    { markVisited, read },
    {
      now: new Date(),
      request: new Request(`${SITE}/calendar/admin/old.ics`),
      siteUrl: SITE,
      token: "old",
    },
  );
  expect(response.status).toBe(404);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(await response.text()).toBe("Not found");
  expect(markVisited).not.toHaveBeenCalled();
});

test("the feed is still served if noting the fetch fails", async () => {
  const read = vi.fn<ReadFeedCourses>(async () => [SPRING]);
  const markVisited = vi.fn<MarkFeedVisited>(async () => {
    throw new Error("offline");
  });
  const response = await adminCalendarRoute(
    { markVisited, read },
    {
      now: new Date("2027-03-01T08:00:00Z"),
      request: new Request(`${SITE}/calendar/admin/${TOKEN}.ics`),
      siteUrl: SITE,
      token: TOKEN,
    },
  );
  expect(response.status).toBe(200);
});

test("the card's links: the address, webcal:// for the calendar app, and Google's add-by-URL page filled in", () => {
  expect(adminCalendarLinks({ siteUrl: `${SITE}/`, token: TOKEN })).toEqual({
    google: `https://calendar.google.com/calendar/u/0/r/settings/addbyurl?cid=webcal%3A%2F%2Fstrongbysofie.se%2Fcalendar%2Fadmin%2F${TOKEN}.ics`,
    https: `${SITE}/calendar/admin/${TOKEN}.ics`,
    webcal: `webcal://strongbysofie.se/calendar/admin/${TOKEN}.ics`,
  });
});

test("a cancelled class stays in the admins' calendar, titled so, with the reason", () => {
  const cancelledAt = Date.parse("2027-02-20T08:00:00.000Z");
  const events = parsed(
    adminCalendarIcs(
      options({
        courses: [
          {
            ...SPRING,
            cancelledClasses: [
              { cancelledAt, date: "2027-03-23", reason: "Jag är sjuk 🤒", sessionId: "tue" },
            ],
          },
        ],
      }),
    ),
  ).events;

  expect(events.map((event) => event.summary)).toEqual([
    "Mammaträning vår · 4/8 bokade",
    "❌ Inställt: Mammaträning vår · 4/8 bokade",
    "Mammaträning vår · 4/8 bokade",
  ]);
  const cancelled = events[1];
  expect(cancelled?.uid).toBe("course-spring-tue-20270323@strongbysofie-admin");
  expect(cancelled?.description.startsWith("Passet är inställt: Jag är sjuk 🤒\n\n")).toBe(true);
  expect(cancelled?.sequence).toBe(1);
  expect(cancelled?.component.getFirstPropertyValue("transp")).toBe("TRANSPARENT");
  expect(String(cancelled?.component.getFirstPropertyValue("last-modified"))).toBe(
    "2027-02-20T08:00:00Z",
  );
  expect(cancelled?.component.getFirstPropertyValue("status")).toBeNull();
});

test("a draft shows too, marked so; published, the same events lose the mark", () => {
  const draft = parsed(
    adminCalendarIcs(options({ courses: [{ ...SPRING, status: "draft" }] })),
  ).events;
  const published = parsed(adminCalendarIcs(options({ courses: [SPRING] }))).events;

  expect(draft.map((event) => event.summary)).toEqual(
    published.map((event) => `📝 Utkast: ${event.summary}`),
  );
  expect(draft[0]?.description).toContain("Kursen är ett utkast");
  // The same UIDs, so a calendar updates them rather than adding new ones.
  expect(draft.map((event) => event.uid)).toEqual(published.map((event) => event.uid));
});
