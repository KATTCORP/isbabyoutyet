import { parseCalendarLocale, parseSessionIds } from "@strongbysofie/backend/src/calendarLinks";
import { firstSessionDate } from "@strongbysofie/backend/src/courses";
import type { CourseSession, PublicCourse } from "@strongbysofie/backend/src/courses";
import { DEFAULT_TIME_ZONE } from "@strongbysofie/backend/src/timeZone";

import { localized, shortDate } from "@/lib/course-format";
import { venueLine } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Session times (`HH:MM`) are wall-clock times in Malmö. */
export const COURSE_TIME_ZONE = DEFAULT_TIME_ZONE;

/** `2027-01-19` + `10:00` → `20270119T100000`, a floating local time for TZID / `ctz`. */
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
  const date = firstSessionDate({ startDate: course.startDate, weekday: opts.session.weekday });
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

/**
 * The weekly repeat of a session day over the course, or `null` for a single
 * class: one occurrence is a plain event, not one that "repeats weekly once".
 */
export function sessionRecurrence(event: SessionEvent) {
  return event.count > 1 ? `RRULE:FREQ=WEEKLY;COUNT=${event.count}` : null;
}

/** A reason in a Google event's details is cut to about this many characters. */
const GOOGLE_REASON_MAX = 80;

/**
 * "❌ Inställt tis 2 feb. – Jag är sjuk 🤒": each class of a session day
 * Sofie cancelled, in date order, for what can't show it as its own event:
 * a one-off Google event. Each reason is cut to `GOOGLE_REASON_MAX`
 * characters, ending in "…".
 */
function cancelledClassLines(course: PublicCourse, opts: Omit<SessionEventOptions, "siteUrl">) {
  return course.cancelledClasses
    .filter((cls) => cls.sessionId === opts.session.id)
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .map((cls) => {
      const chars = Array.from(cls.reason);
      const reason =
        chars.length <= GOOGLE_REASON_MAX
          ? cls.reason
          : `${chars
              .slice(0, GOOGLE_REASON_MAX - 1)
              .join("")
              .trimEnd()}…`;
      return m.calendar_cancelled_class_line(
        { day: shortDate(cls.date, opts.locale), reason },
        { locale: opts.locale },
      );
    });
}

/**
 * The cancelled classes in a Google event's details stop at about this
 * many characters once URL-encoded (then "…"), so a long course can't make
 * the link too long for Google or a browser.
 */
const GOOGLE_CANCELLED_MAX = 1500;

/**
 * Google Calendar's "add event" page for one session day, repeating weekly
 * for the whole course, in Malmö time: a copy that never updates, so its
 * details name the classes Sofie cancelled so far.
 * https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/google.md
 *
 * @internal Exported for tests; the site links `googleCalendarResponse`'s route.
 */
export function googleCalendarSessionUrl(course: PublicCourse, opts: SessionEventOptions) {
  const event = sessionEvent(course, opts);
  // A one-off copy can't show a cancellation as its own event, so the
  // details name each one first.
  const lines = cancelledClassLines(course, { locale: opts.locale, session: opts.session });
  const kept = lines.filter(
    (_, index) =>
      encodeURIComponent(lines.slice(0, index + 1).join("\n\n")).length <= GOOGLE_CANCELLED_MAX,
  );
  const cancelled = kept.length < lines.length ? [...kept, "…"] : kept;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    ctz: COURSE_TIME_ZONE,
    dates: `${event.start}/${event.end}`,
    details: [...cancelled, event.description].join("\n\n"),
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
