import type { CourseSession, PublicCourse, Weekday } from "@strongbysofie/backend/src/courses";
import { DEFAULT_TIME_ZONE } from "@strongbysofie/backend/src/timeZone";

import { localized } from "@/lib/course-format";
import { venueLine } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Session times (`HH:MM`) are wall-clock times in Malmö. */
export const COURSE_TIME_ZONE = DEFAULT_TIME_ZONE;

/**
 * Where a course's calendar file lives: every session of the round as
 * events (`src/routes/calendar/{$slug}[.]ics.ts`). Designs link "add to
 * calendar" here.
 */
export function courseCalendarPath(course: Pick<PublicCourse, "slug">) {
  return `/calendar/${course.slug}.ics`;
}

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
  const url = `${opts.siteUrl}/`;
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
export function sessionRecurrence(event: SessionEvent) {
  return `RRULE:FREQ=WEEKLY;COUNT=${event.count}`;
}

/**
 * Google Calendar's "add event" page for one session day, repeating weekly
 * for the whole course, in Malmö time.
 * https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/google.md
 */
export function googleCalendarSessionUrl(
  course: PublicCourse,
  opts: Pick<SessionEventOptions, "locale" | "session">,
) {
  const event = sessionEvent(course, { ...opts, siteUrl: import.meta.env.VITE_SITE_URL });
  const params = new URLSearchParams({
    action: "TEMPLATE",
    ctz: COURSE_TIME_ZONE,
    dates: `${event.start}/${event.end}`,
    details: event.description,
    location: event.location,
    recur: sessionRecurrence(event),
    text: event.summary,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
