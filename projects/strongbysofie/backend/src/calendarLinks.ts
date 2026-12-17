/**
 * The addresses of a course's calendar links, on the web app's own routes:
 *
 * - `/calendar/<course>.ics`: every session day as a weekly event;
 *   `?sessions=tue,thu` keeps only those days (a booking's).
 * - `/calendar/<course>/google/<sessionId>`: redirects to Google Calendar's
 *   "add event" page for that day, built from the course as it is now, so an
 *   edited time or venue is right even in an old email.
 *
 * `<course>` is the course's id or a slug (`courses.getPublicByRef`); the
 * web app redirects anything but the current slug to it. The site's own
 * pages link the slug; the emails link the id, which survives renames.
 * Both take `?lang=sv|en` for the event's text; without it, the visitor's
 * language. The site links them as paths, the emails as whole URLs with the
 * participant's language. The web app answers them (`web/src/routes/calendar/`).
 */
import type { CourseSession } from "./courses";
import { weekdayPlural } from "./courses";
import { SUPPORTED_LOCALES } from "./i18n";
import type { SupportedLocale } from "./i18n";

/** A calendar file: the course's, or only some of its days. */
export type CalendarFileLink = {
  /** The course's id (a link to keep) or slug (a link on the site). */
  readonly courseRef: string;
  /** The language of the events' text; `null` for the visitor's. */
  readonly locale: SupportedLocale | null;
  /** Only these session days, in this order; `null` for every day of the course. */
  readonly sessionIds: ReadonlyArray<string> | null;
};

/** `path?name=value&…` for the params that have a value (already encoded). */
function withQuery(path: string, params: ReadonlyArray<readonly [string, string | null]>) {
  const query = params
    .flatMap(([name, value]) => (value === null ? [] : [`${name}=${value}`]))
    .join("&");
  return query === "" ? path : `${path}?${query}`;
}

/** `/calendar/<courseRef>.ics`, with `?sessions=tue,thu` and `?lang=` when given. */
export function calendarFilePath(link: CalendarFileLink) {
  const sessions =
    link.sessionIds === null ? null : link.sessionIds.map((id) => encodeURIComponent(id)).join(",");
  return withQuery(`/calendar/${encodeURIComponent(link.courseRef)}.ics`, [
    ["sessions", sessions],
    ["lang", link.locale],
  ]);
}

/** One session day's Google Calendar link. */
export type GoogleCalendarLink = {
  /** The course's id (a link to keep) or slug (a link on the site). */
  readonly courseRef: string;
  readonly locale: SupportedLocale | null;
  readonly sessionId: string;
};

/** `/calendar/<courseRef>/google/<sessionId>`, with `?lang=` when given. */
export function googleCalendarPath(link: GoogleCalendarLink) {
  const path = `/calendar/${encodeURIComponent(link.courseRef)}/google/${encodeURIComponent(link.sessionId)}`;
  return withQuery(path, [["lang", link.locale]]);
}

/** `?lang=`: a language of the site, or `null` (the visitor's) for anything else. */
export function parseCalendarLocale(value: string | null): SupportedLocale | null {
  return SUPPORTED_LOCALES.find((locale) => locale === value) ?? null;
}

/** `?sessions=tue,thu` → `["tue", "thu"]`; missing or empty → `null` (every day). */
export function parseSessionIds(value: string | null): ReadonlyArray<string> | null {
  const ids = (value ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
  return ids.length === 0 ? null : ids;
}

/**
 * The course's session days a booking chose, in the order chosen; ids the
 * course no longer has are left out.
 */
export function bookedSessions<Session extends Pick<CourseSession, "id">>(
  sessions: ReadonlyArray<Session>,
  sessionIds: ReadonlyArray<string>,
): Array<Session> {
  return sessionIds.flatMap((id) => sessions.find((session) => session.id === id) ?? []);
}

/** One link in an email: what it says and where it leads. */
export type CalendarEmailLink = {
  /** The day it adds (`Tisdagar`), or `null` when it is the only day. */
  readonly day: string | null;
  readonly url: string;
};

/** A booking's calendar links, as whole URLs for its emails. */
export type BookingCalendarLinks = {
  readonly google: ReadonlyArray<CalendarEmailLink>;
  /** The `.ics` file with only the booked days. */
  readonly ics: string;
};

/** The course a booking is on and the session days it booked, in the order chosen. */
export type BookedCalendar = {
  /** The course's id: emails are kept, and an id outlives renames. */
  readonly courseRef: string;
  readonly sessions: ReadonlyArray<Pick<CourseSession, "id" | "weekday">>;
};

/**
 * The links an email gives for exactly the days booked, in the
 * participant's language: one `.ics` file and one Google link per day.
 */
export function bookingCalendarLinks(
  booked: BookedCalendar,
  opts: { readonly locale: SupportedLocale; readonly siteUrl: string },
): BookingCalendarLinks {
  const site = opts.siteUrl.replace(/\/$/, "");
  const single = booked.sessions.length === 1;
  return {
    google: booked.sessions.map((session) => ({
      day: single ? null : weekdayPlural(opts.locale, session.weekday),
      url: `${site}${googleCalendarPath({ courseRef: booked.courseRef, locale: opts.locale, sessionId: session.id })}`,
    })),
    ics: `${site}${calendarFilePath({
      courseRef: booked.courseRef,
      locale: opts.locale,
      sessionIds: booked.sessions.map((session) => session.id),
    })}`,
  };
}
