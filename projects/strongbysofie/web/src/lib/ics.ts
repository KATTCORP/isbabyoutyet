import { bookedSessions } from "@strongbysofie/backend/src/calendarLinks";
import type { CancelledClass, PublicCourse } from "@strongbysofie/backend/src/courses";

import { COURSE_TIME_ZONE, localDateTime, sessionEvent, sessionRecurrence } from "@/lib/calendar";
import { localized } from "@/lib/course-format";
import { noIndexHeaders } from "@/lib/robots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * A course as an iCalendar file (RFC 5545): one weekly repeating event per
 * session day, in Malmö time, and each class Sofie cancelled as its own
 * event in the series, titled "❌ Inställt", with the reason. Served at
 * `/calendar/<slug>.ics`, optionally with only a booking's days
 * (`?sessions=tue,thu`).
 */

const CRLF = "\r\n";
/** RFC 5545 §3.1: content lines are folded after at most 75 octets. */
const MAX_LINE_OCTETS = 75;

const encoder = new TextEncoder();

/** RFC 5545 §3.3.11 TEXT: backslash, semicolon, comma and newlines are escaped. */
export function escapeText(text: string) {
  return text
    .replaceAll("\\", String.raw`\\`)
    .replaceAll(";", String.raw`\;`)
    .replaceAll(",", String.raw`\,`)
    .replaceAll(/\r\n|\r|\n/g, String.raw`\n`);
}

/**
 * Splits a content line into folded lines of at most 75 octets each (the
 * leading space of a continuation counts). Never splits a UTF-8 character.
 *
 * @internal Exported for tests.
 */
export function foldLine(line: string) {
  const lines: Array<string> = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > MAX_LINE_OCTETS) {
      lines.push(current);
      current = " ";
      octets = 1;
    }
    current += char;
    octets += size;
  }
  lines.push(current);
  return lines.join(CRLF);
}

/** `2026-12-15T09:30:12.345Z` → `20261215T093012Z`. */
export function utcDateTime(date: Date) {
  return `${date.toISOString().slice(0, 19).replaceAll(/[-:]/g, "")}Z`;
}

/**
 * Europe/Stockholm since 1996: CEST from the last Sunday of March 02:00,
 * CET from the last Sunday of October 03:00.
 */
const STOCKHOLM_TIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${COURSE_TIME_ZONE}`,
  `X-LIC-LOCATION:${COURSE_TIME_ZONE}`,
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
] as const;

/**
 * How often a subscribed course file asks to be fetched again. Apple and
 * Outlook may honour it; Google ignores it and fetches a subscription when
 * it likes, about every 12–24 hours, so a cancelled class can take a day to
 * show there (the email is what tells people in time).
 */
const COURSE_REFRESH = "PT1H";

export type CourseIcsOptions = {
  readonly course: PublicCourse;
  readonly locale: Locale;
  /** DTSTAMP: when the file was made. */
  readonly now: Date;
  /** Only these session days (a booking's), in this order; `null` for every day. */
  readonly sessionIds: ReadonlyArray<string> | null;
  /** The site's origin, e.g. `https://strongbysofie.se`. */
  readonly siteUrl: string;
};

/**
 * The course's `.ics` file: CRLF line endings, folded, ending in CRLF.
 *
 * @internal Exported for tests.
 */
export function courseIcs(opts: CourseIcsOptions) {
  const course = opts.course;
  const stamp = utcDateTime(opts.now);
  const sessions =
    opts.sessionIds === null ? course.sessions : bookedSessions(course.sessions, opts.sessionIds);
  const options = { locale: opts.locale } satisfies { locale: Locale };
  const events = sessions.flatMap((session) => {
    const event = sessionEvent(course, {
      locale: opts.locale,
      session,
      siteUrl: opts.siteUrl,
    });
    const recurrence = sessionRecurrence(event);
    // By id: the same event after a rename, so importing again updates it.
    const uid = `UID:${course.id}-${session.id}@strongbysofie`;
    const cancelled = course.cancelledClasses.filter((cls) => cls.sessionId === session.id);
    /**
     * A class as it is: on, or cancelled. A cancelled class stays in the
     * calendar, titled so, with the reason (never `STATUS:CANCELLED`, which
     * Google takes as "delete": the reason would go with it), and no longer
     * busy time; `SEQUENCE` and `LAST-MODIFIED` say it changed.
     */
    const lines = (cls: CancelledClass | undefined) =>
      cls === undefined
        ? [
            `SUMMARY:${escapeText(event.summary)}`,
            `LOCATION:${escapeText(event.location)}`,
            `DESCRIPTION:${escapeText(event.description)}`,
          ]
        : [
            "SEQUENCE:1",
            `LAST-MODIFIED:${utcDateTime(new Date(cls.cancelledAt))}`,
            "TRANSP:TRANSPARENT",
            `SUMMARY:${escapeText(m.calendar_cancelled_summary({ summary: event.summary }, options))}`,
            `LOCATION:${escapeText(event.location)}`,
            `DESCRIPTION:${escapeText(
              `${m.calendar_cancelled_description({ reason: cls.reason }, options)}\n\n${event.description}`,
            )}`,
          ];
    const first = event.start.slice(0, 8);
    const master = [
      "BEGIN:VEVENT",
      uid,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${COURSE_TIME_ZONE}:${event.start}`,
      `DTEND;TZID=${COURSE_TIME_ZONE}:${event.end}`,
      ...(recurrence === null ? [] : [recurrence]),
      // A single class is its one class: cancelled, the event itself says so.
      ...lines(
        recurrence === null
          ? cancelled.find((cls) => cls.date.replaceAll("-", "") === first)
          : undefined,
      ),
      `URL:${event.url}`,
      "END:VEVENT",
    ];
    // A class of a weekly series: its own event in the series (`RECURRENCE-ID`), changed.
    const overrides =
      recurrence === null
        ? []
        : cancelled.flatMap((cls) => {
            const start = localDateTime(cls.date, session.startTime);
            return [
              "BEGIN:VEVENT",
              uid,
              `DTSTAMP:${stamp}`,
              `RECURRENCE-ID;TZID=${COURSE_TIME_ZONE}:${start}`,
              `DTSTART;TZID=${COURSE_TIME_ZONE}:${start}`,
              `DTEND;TZID=${COURSE_TIME_ZONE}:${localDateTime(cls.date, session.endTime)}`,
              ...lines(cls),
              `URL:${event.url}`,
              "END:VEVENT",
            ];
          });
    return [...master, ...overrides];
  });
  return icsCalendar({
    events,
    headers: [
      // Someone may subscribe to it (`webcal://`): asked of their calendar app (`COURSE_REFRESH`).
      `REFRESH-INTERVAL;VALUE=DURATION:${COURSE_REFRESH}`,
      `X-PUBLISHED-TTL:${COURSE_REFRESH}`,
    ],
    name: localized(course.title, opts.locale),
  });
}

/** A calendar's content lines, before folding. */
export type IcsCalendar = {
  /** Every VEVENT's lines, `BEGIN:VEVENT` to `END:VEVENT`. */
  readonly events: ReadonlyArray<string>;
  /** More calendar properties, e.g. how often to refresh a subscription. */
  readonly headers: ReadonlyArray<string>;
  /** What a calendar app names it (`X-WR-CALNAME`). */
  readonly name: string;
};

/** A whole `.ics` file in Malmö time: CRLF line endings, folded, ending in CRLF. */
export function icsCalendar(calendar: IcsCalendar) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Strong by Sofie//Courses//SV",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendar.name)}`,
    `X-WR-TIMEZONE:${COURSE_TIME_ZONE}`,
    ...calendar.headers,
    ...STOCKHOLM_TIMEZONE,
    ...calendar.events,
    "END:VCALENDAR",
  ];
  return lines.map((line) => foldLine(line)).join(CRLF) + CRLF;
}

/**
 * The HTTP answer for `/calendar/<slug>.ics` (`calendarFilePath`): the file,
 * shown inline so a calendar app or browser opens it, or 404 when no public
 * course has that slug or none of the days asked for (`?sessions=`) is one
 * of its days. A day Sofie removed is left out, so the subscriptions of the
 * people who booked it keep working for their other days.
 */
export function courseIcsResponse(
  course: PublicCourse | null,
  opts: Omit<CourseIcsOptions, "course">,
) {
  if (
    !course ||
    (opts.sessionIds !== null && bookedSessions(course.sessions, opts.sessionIds).length === 0)
  ) {
    return new Response("Not found", {
      headers: { "Content-Type": "text/plain; charset=utf-8", ...noIndexHeaders() },
      status: 404,
    });
  }
  return new Response(courseIcs({ ...opts, course }), {
    headers: {
      // Cached as `cdn-cache.ts` says: per language, until the course changes.
      "Content-Disposition": `inline; filename="${course.slug}.ics"`,
      "Content-Type": "text/calendar; charset=utf-8",
      ...noIndexHeaders(),
    },
  });
}
