import { parseCalendarLocale, parseSessionIds } from "@strongbysofie/backend/src/calendarLinks";
import type { CourseSession, PublicCourse, Weekday } from "@strongbysofie/backend/src/courses";
import { DEFAULT_TIME_ZONE } from "@strongbysofie/backend/src/timeZone";

import { localized } from "@/lib/course-format";
import { venueLine } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Session times (`HH:MM`) are wall-clock times in Malmö. */
export const COURSE_TIME_ZONE = DEFAULT_TIME_ZONE;

/** ISO weekday (1 = Monday … 7 = Sunday) of a `YYYY-MM-DD` date. */
function isoWeekday(date: Date) {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

/**
 * The first `YYYY-MM-DD` on or after `startDate` that falls on `weekday`:
 * the first meeting of that session day. Calendar dates only, so no time
 * zone or DST can shift it.
 *
 * @internal Exported for tests.
 */
export function firstSessionDate(startDate: string, weekday: Weekday) {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + ((weekday - isoWeekday(date) + 7) % 7));
  return date.toISOString().slice(0, 10);
}

/**
 * `2027-01-19` + `10:00` → `20270119T100000`, a floating local time for TZID / `ctz`.
 *
 * @internal Exported for tests.
 */
export function localDateTime(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

/** One session day of a course as a weekly repeating calendar event. */
export type SessionEvent = {
  /** Weekly occurrences: one per course week. */
  readonly count: number;
  readonly description: string;
  /** Local (`COURSE_TIME_ZONE`) basic-format date-times, e.g. `20270119T110000`. */
  readonly end: string;
  readonly location: string;
  readonly start: string;
  readonly summary: string;
  readonly url: string;
};

export type SessionEventOptions = {
  readonly locale: Locale;
  readonly session: CourseSession;
  /** The site's origin, e.g. `https://strongbysofie.se`. */
  readonly siteUrl: string;
};

/** What a calendar shows for one session day: shared by the .ics file and Google links. */
export function sessionEvent(course: PublicCourse, opts: SessionEventOptions): SessionEvent {
  const date = firstSessionDate(course.startDate, opts.session.weekday);
  // The course's page by id: a calendar keeps it, and the id outlives a
  // rename (the page redirects to the current slug).
  const url = `${opts.siteUrl}/book/${encodeURIComponent(course.id)}`;
  const note = opts.session.note ? localized(opts.session.note, opts.locale) : null;
  return {
    count: course.weeks,
    description: [localized(course.summary, opts.locale), note, url]
      .filter((part) => part !== null)
      .join("\n\n"),
    end: localDateTime(date, opts.session.endTime),
    location: venueLine(course.venue),
    start: localDateTime(date, opts.session.startTime),
    summary: m.calendar_event_summary(
      { course: localized(course.title, opts.locale) },
      { locale: opts.locale },
    ),
    url,
  };
}

/** The weekly repeat rule for a session day's event. */
/**
 * The weekly repeat of a session day over the course, or `null` for a single
 * class: one occurrence is a plain event, not one that "repeats weekly once".
 */
export function sessionRecurrence(event: SessionEvent) {
  return event.count > 1 ? `RRULE:FREQ=WEEKLY;COUNT=${event.count}` : null;
}

/**
 * Google Calendar's "add event" page for one session day, repeating weekly
 * for the whole course, in Malmö time.
 * https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/google.md
 *
 * @internal Exported for tests; the site links `googleCalendarResponse`'s route.
 */
export function googleCalendarSessionUrl(course: PublicCourse, opts: SessionEventOptions) {
  const event = sessionEvent(course, opts);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    ctz: COURSE_TIME_ZONE,
    dates: `${event.start}/${event.end}`,
    details: event.description,
    location: event.location,
    text: event.summary,
  });
  const recurrence = sessionRecurrence(event);
  if (recurrence !== null) {
    params.set("recur", recurrence);
  }
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** What `/calendar/<slug>/google/<sessionId>` was asked for. */
export type GoogleCalendarRequest = {
  readonly locale: Locale;
  readonly sessionId: string;
  readonly siteUrl: string;
};

/**
 * Never indexed. Cached as `cdn-cache.ts` says: on the CDN until the course
 * changes (the redirect follows the course as it is now), never by browsers.
 */
const REDIRECT_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow",
} as const satisfies Record<string, string>;

/**
 * The HTTP answer for `/calendar/<slug>/google/<sessionId>`
 * (`googleCalendarPath`): a `302` to Google Calendar's page for that
 * session day, built from the course as it is now, so a link in an old
 * email follows an edited time or venue. Any public course (open, full or
 * closed): people book, then the course fills up or ends. `404` for no
 * public course with that slug, or no such day on it.
 */
export function googleCalendarResponse(
  course: PublicCourse | null,
  request: GoogleCalendarRequest,
) {
  const session = course?.sessions.find((candidate) => candidate.id === request.sessionId);
  if (!course || !session) {
    return new Response("Not found", {
      headers: { ...REDIRECT_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
      status: 404,
    });
  }
  const location = googleCalendarSessionUrl(course, {
    locale: request.locale,
    session,
    siteUrl: request.siteUrl,
  });
  return new Response(null, { headers: { ...REDIRECT_HEADERS, Location: location }, status: 302 });
}

/** What a calendar route's query asks for. */
export type CalendarQuery = {
  /** `?lang=`, or the visitor's language. */
  readonly locale: Locale;
  /** `?sessions=tue,thu`, or `null` for every day. */
  readonly sessionIds: ReadonlyArray<string> | null;
};

/** Reads `?lang=` and `?sessions=` off a calendar route's request. */
export function calendarQuery(request: Request, visitorLocale: Locale): CalendarQuery {
  const query = new URL(request.url).searchParams;
  return {
    locale: parseCalendarLocale(query.get("lang")) ?? visitorLocale,
    sessionIds: parseSessionIds(query.get("sessions")),
  };
}
