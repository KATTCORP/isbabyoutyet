import { api } from "@strongbysofie/backend/convex/_generated/api";
import { calendarFeedEarliestDate } from "@strongbysofie/backend/src/calendarFeed";
import { parseCalendarLocale } from "@strongbysofie/backend/src/calendarLinks";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import type { FunctionReturnType } from "convex/server";

import { classDates } from "@strongbysofie/backend/src/courses";

import { COURSE_TIME_ZONE, localDateTime } from "@/lib/calendar";
import { localized } from "@/lib/course-format";
import { escapeText, icsCalendar, utcDateTime } from "@/lib/ics";
import { venueLine } from "@/lib/maps";
import { noIndexHeaders } from "@/lib/robots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * The admins' calendar of every class, at `/calendar/admin/<token>.ics`
 * (`calendarFeed.ts` in the backend keeps one token per admin): one event
 * per class of every course that isn't deleted, drafts too (titled
 * "📝 Utkast"), titled with how many are booked (and "❌ Inställt" with the
 * reason, for a class Sofie cancelled), for an admin's calendar app to
 * subscribe to. The same for every admin. Counts only, never who.
 */

/**
 * A course as `calendarFeed.courses` answers it.
 *
 * @internal Exported for tests.
 */
export type FeedCourse = NonNullable<FunctionReturnType<typeof api.calendarFeed.courses>>[number];

/** What calendar apps that honour it are asked: fetch again every 15 minutes. */
const REFRESH = "PT15M";

/** The feed's path for `token`. */
function adminCalendarPath(token: string) {
  return `/calendar/admin/${encodeURIComponent(token)}.ics`;
}

/** The addresses the admin's calendar card offers. */
export type AdminCalendarLinks = {
  /**
   * Google Calendar's "add by URL" page with the feed filled in
   * (`?cid=`, the `webcal://` address): the route that works from its
   * Android app too.
   */
  readonly google: string;
  /** The feed itself, to paste into a calendar app (or Google's "add by URL" page). */
  readonly https: string;
  /** The same as `webcal://`, which opens the device's calendar app to subscribe. */
  readonly webcal: string;
};

export function adminCalendarLinks(opts: { siteUrl: string; token: string }): AdminCalendarLinks {
  const https = `${opts.siteUrl.replace(/\/$/, "")}${adminCalendarPath(opts.token)}`;
  const webcal = https.replace(/^https?:/, "webcal:");
  return {
    google: `https://calendar.google.com/calendar/u/0/r/settings/addbyurl?cid=${encodeURIComponent(webcal)}`,
    https,
    webcal,
  };
}

const STATUS_LINES = {
  closed: (options) => m.admin_calendar_event_closed({}, options),
  draft: (options) => m.admin_calendar_event_draft({}, options),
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
    const counted =
      spots === null
        ? m.admin_calendar_event_summary_unlimited({ booked, course: title }, options)
        : m.admin_calendar_event_summary({ booked, course: title, spots: String(spots) }, options);
    // A draft says so; published, the same events (same UIDs) lose the prefix.
    const summary =
      course.status === "draft"
        ? m.admin_calendar_event_draft_summary({ summary: counted }, options)
        : counted;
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
    const dates = classDates({
      startDate: course.startDate,
      weekday: session.weekday,
      weeks: course.weeks,
    });
    return dates
      .filter((date) => date >= opts.earliest)
      .flatMap((date) => {
        const cancelled = course.cancelledClasses.find(
          (cls) => cls.sessionId === session.id && cls.date === date,
        );
        // Cancelled, it stays, titled so and with the reason, no longer busy time.
        const changed =
          cancelled === undefined
            ? [`SUMMARY:${escapeText(summary)}`, `DESCRIPTION:${escapeText(description)}`]
            : [
                "SEQUENCE:1",
                `LAST-MODIFIED:${utcDateTime(new Date(cancelled.cancelledAt))}`,
                "TRANSP:TRANSPARENT",
                `SUMMARY:${escapeText(m.calendar_cancelled_summary({ summary }, options))}`,
                `DESCRIPTION:${escapeText(
                  `${m.calendar_cancelled_description({ reason: cancelled.reason }, options)}\n\n${description}`,
                )}`,
              ];
        return [
          "BEGIN:VEVENT",
          // Stable per class: an edited count or time updates the same event.
          `UID:${course.id}-${session.id}-${date.replaceAll("-", "")}@strongbysofie-admin`,
          `DTSTAMP:${utcDateTime(opts.now)}`,
          `DTSTART;TZID=${COURSE_TIME_ZONE}:${localDateTime(date, session.startTime)}`,
          `DTEND;TZID=${COURSE_TIME_ZONE}:${localDateTime(date, session.endTime)}`,
          ...changed,
          `LOCATION:${escapeText(venueLine(course.venue))}`,
          `URL:${adminUrl}`,
          "END:VEVENT",
        ];
      });
  });
}

/**
 * The feed: every class from half a year back on, in Malmö time.
 *
 * @internal Exported for tests.
 */
export function adminCalendarIcs(opts: AdminCalendarOptions) {
  const earliest = calendarFeedEarliestDate(stockholmDate(opts.now.getTime()));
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
 * once (`finishCaching` keeps this route's own `private, max-age`).
 */
const FEED_CACHE = "private, max-age=300";

/**
 * Runs `calendarFeed.courses`: `client.query.bind(client)` of a `ConvexHttpClient`.
 *
 * @internal Exported for tests.
 */
export type ReadFeedCourses = (
  query: typeof api.calendarFeed.courses,
  args: { token: string },
) => Promise<ReadonlyArray<FeedCourse> | null>;

/**
 * Runs `calendarFeed.markVisited`: `client.mutation.bind(client)` of a `ConvexHttpClient`.
 *
 * @internal Exported for tests.
 */
export type MarkFeedVisited = (
  mutation: typeof api.calendarFeed.markVisited,
  args: { token: string },
) => Promise<null>;

/** The backend calls `/calendar/admin/<token>.ics` makes. */
export type AdminFeedBackend = {
  readonly markVisited: MarkFeedVisited;
  readonly read: ReadFeedCourses;
};

/** What `/calendar/admin/<token>.ics` is asked. */
export type AdminCalendarRequest = {
  readonly now: Date;
  readonly request: Request;
  readonly siteUrl: string;
  readonly token: string;
};

/**
 * `/calendar/admin/<token>.ics`: the feed in Swedish (or `?lang=en`), or
 * `404` for a token that isn't an admin's current one (or whose admin is
 * an admin no longer). Serving it notes the address's first fetch
 * (`calendarFeed.markVisited`, which writes only once), so `/admin` stops
 * asking that admin to add it to their calendar. The CDN
 * never keeps this route (`cdn-cache.ts`), so a calendar's first fetch
 * always reaches here.
 */
export async function adminCalendarRoute(feed: AdminFeedBackend, route: AdminCalendarRequest) {
  const courses = await feed.read(api.calendarFeed.courses, { token: route.token });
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
  // A failed note mustn't cost the admin their calendar: the next fetch tries again.
  await feed.markVisited(api.calendarFeed.markVisited, { token: route.token }).catch(() => null);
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
