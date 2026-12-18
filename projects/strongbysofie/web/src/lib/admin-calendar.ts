import { api } from "@strongbysofie/backend/convex/_generated/api";
import { parseCalendarLocale } from "@strongbysofie/backend/src/calendarLinks";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import type { FunctionReturnType } from "convex/server";

import { COURSE_TIME_ZONE, firstSessionDate, localDateTime } from "@/lib/calendar";
import { localized } from "@/lib/course-format";
import { escapeText, icsCalendar, utcDateTime } from "@/lib/ics";
import { venueLine } from "@/lib/maps";
import { noIndexHeaders } from "@/lib/robots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * Sofie's calendar of every class, at `/calendar/admin/<token>.ics`
 * (`calendarFeed.ts` in the backend keeps the token): one event per class
 * of every course that isn't a draft, titled with how many are booked, for
 * her calendar app to subscribe to. Counts only, never who.
 */

/**
 * A course as `calendarFeed.courses` answers it.
 *
 * @internal Exported for tests.
 */
export type FeedCourse = NonNullable<FunctionReturnType<typeof api.calendarFeed.courses>>[number];

/** How far back the feed reaches: classes older than this are dropped. */
const MONTHS_BACK = 6;

/** What calendar apps that honour it are asked: fetch again every 15 minutes. */
const REFRESH = "PT15M";

/** The feed's path for `token`. */
function adminCalendarPath(token: string) {
  return `/calendar/admin/${encodeURIComponent(token)}.ics`;
}

/** The addresses the admin's calendar card offers. */
export type AdminCalendarLinks = {
  /** Google Calendar's "add this calendar" page for the feed. */
  readonly google: string;
  /** The feed itself, to paste into a calendar app. */
  readonly https: string;
  /** The same as `webcal://`, which opens the device's calendar app to subscribe. */
  readonly webcal: string;
};

export function adminCalendarLinks(opts: { siteUrl: string; token: string }): AdminCalendarLinks {
  const https = `${opts.siteUrl.replace(/\/$/, "")}${adminCalendarPath(opts.token)}`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return {
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    https,
    webcal,
  };
}

/** `YYYY-MM-DD` plus `days`, by the calendar only. */
function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** The first day the feed still shows: `MONTHS_BACK` months before today in Malmö. */
function earliestDate(now: Date) {
  const date = new Date(`${stockholmDate(now.getTime())}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() - MONTHS_BACK);
  return date.toISOString().slice(0, 10);
}

const STATUS_LINES = {
  closed: (options) => m.admin_calendar_event_closed({}, options),
  full: (options) => m.admin_calendar_event_full({}, options),
  open: (options) => m.admin_calendar_event_open({}, options),
} as const satisfies Record<FeedCourse["status"], (options: { locale: Locale }) => string>;

export type AdminCalendarOptions = {
  readonly courses: ReadonlyArray<FeedCourse>;
  readonly locale: Locale;
  /** DTSTAMP, and where "half a year back" starts. */
  readonly now: Date;
  /** The site's origin, e.g. `https://strongbysofie.se`. */
  readonly siteUrl: string;
};

/** One VEVENT per class: each session day of each course week. */
function courseEvents(course: FeedCourse, opts: AdminCalendarOptions & { earliest: string }) {
  const options = { locale: opts.locale } satisfies { locale: Locale };
  const title = localized(course.title, opts.locale);
  const adminUrl = `${opts.siteUrl}/admin/courses/${encodeURIComponent(course.id)}`;
  const spots = course.spotsPerSession;
  return course.sessions.flatMap((session) => {
    const booked = String(session.booked);
    const summary =
      spots === null
        ? m.admin_calendar_event_summary_unlimited({ booked, course: title }, options)
        : m.admin_calendar_event_summary({ booked, course: title, spots: String(spots) }, options);
    const places =
      spots === null
        ? m.admin_calendar_event_places_unlimited({ booked }, options)
        : m.admin_calendar_event_places(
            { booked, free: String(Math.max(0, spots - session.booked)), spots: String(spots) },
            options,
          );
    const note = session.note ? localized(session.note, opts.locale) : null;
    const description = [
      places,
      STATUS_LINES[course.status](options),
      note,
      `${m.admin_calendar_event_stale({}, options)}\n${adminUrl}`,
    ]
      .filter((part) => part !== null)
      .join("\n\n");
    const first = firstSessionDate(course.startDate, session.weekday);
    return Array.from({ length: course.weeks }, (_, week) => addDays(first, week * 7))
      .filter((date) => date >= opts.earliest)
      .flatMap((date) => [
        "BEGIN:VEVENT",
        // Stable per class: an edited count or time updates the same event.
        `UID:${course.id}-${session.id}-${date.replaceAll("-", "")}@strongbysofie-admin`,
        `DTSTAMP:${utcDateTime(opts.now)}`,
        `DTSTART;TZID=${COURSE_TIME_ZONE}:${localDateTime(date, session.startTime)}`,
        `DTEND;TZID=${COURSE_TIME_ZONE}:${localDateTime(date, session.endTime)}`,
        `SUMMARY:${escapeText(summary)}`,
        `LOCATION:${escapeText(venueLine(course.venue))}`,
        `DESCRIPTION:${escapeText(description)}`,
        `URL:${adminUrl}`,
        "END:VEVENT",
      ]);
  });
}

/**
 * The feed: every class from half a year back on, in Malmö time.
 *
 * @internal Exported for tests.
 */
export function adminCalendarIcs(opts: AdminCalendarOptions) {
  const earliest = earliestDate(opts.now);
  return icsCalendar({
    events: opts.courses.flatMap((course) => courseEvents(course, { ...opts, earliest })),
    headers: [
      // Asked of the calendar app; Apple and Outlook may honour them, Google doesn't.
      `REFRESH-INTERVAL;VALUE=DURATION:${REFRESH}`,
      `X-PUBLISHED-TTL:${REFRESH}`,
    ],
    name: m.admin_calendar_feed_name({}, { locale: opts.locale }),
  });
}

/**
 * Kept by the calendar app (and the browser) for five minutes, never by
 * the CDN: the token is a secret, and a changed one must stop working at
 * once (`finishCaching` keeps a route's own `private`).
 */
const FEED_CACHE = "private, max-age=300";

/** Runs `calendarFeed.courses`: `client.query.bind(client)` of a `ConvexHttpClient`. */
export type ReadFeedCourses = (
  query: typeof api.calendarFeed.courses,
  args: { token: string },
) => Promise<ReadonlyArray<FeedCourse> | null>;

/** What `/calendar/admin/<token>.ics` is asked. */
export type AdminCalendarRequest = {
  readonly now: Date;
  readonly request: Request;
  readonly siteUrl: string;
  readonly token: string;
};

/**
 * `/calendar/admin/<token>.ics`: the feed in Swedish (or `?lang=en`), or
 * `404` for a token that isn't the current one.
 */
export async function adminCalendarRoute(read: ReadFeedCourses, route: AdminCalendarRequest) {
  const courses = await read(api.calendarFeed.courses, { token: route.token });
  if (courses === null) {
    return new Response("Not found", {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "text/plain; charset=utf-8",
        ...noIndexHeaders(),
      },
      status: 404,
    });
  }
  const lang = new URL(route.request.url).searchParams.get("lang");
  const ics = adminCalendarIcs({
    courses,
    locale: parseCalendarLocale(lang) ?? "sv",
    now: route.now,
    siteUrl: route.siteUrl,
  });
  return new Response(ics, {
    headers: {
      "Cache-Control": FEED_CACHE,
      "Content-Disposition": 'inline; filename="strongbysofie.ics"',
      "Content-Type": "text/calendar; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      ...noIndexHeaders(),
    },
  });
}
