import { firstSessionDate } from "@strongbysofie/backend/src/courses";
import type {
  CourseKind,
  CourseSession,
  Localized,
  PublicCourse,
  PublicCourseStatus,
  Weekday,
} from "@strongbysofie/backend/src/courses";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Shared course wording for every design, so they all say the same thing. */

const intlLocale = {
  en: "en-GB",
  sv: "sv-SE",
} as const satisfies Record<Locale, string>;

export function localized(text: Localized, locale: Locale) {
  return text[locale];
}

const weekdayPlurals = {
  1: m.weekday_plural_1,
  2: m.weekday_plural_2,
  3: m.weekday_plural_3,
  4: m.weekday_plural_4,
  5: m.weekday_plural_5,
  6: m.weekday_plural_6,
  7: m.weekday_plural_7,
} as const satisfies Record<Weekday, () => string>;

/** "tisdagar" / "Tuesdays". */
export function weekdayPlural(weekday: Weekday) {
  return weekdayPlurals[weekday]();
}

/** "19 januari 2027" / "19 January 2027". */
export function courseStartDate(course: Pick<PublicCourse, "startDate">, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${course.startDate}T00:00:00Z`));
}

/** "19 jan." / "19 Jan": the start date where space is tight. */
export function courseStartShort(course: PublicCourse, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${course.startDate}T00:00:00Z`));
}

/** 1 January 2024 was a Monday, so day `n` of that month is weekday `n`. */
function weekdayShort(weekday: Weekday, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], { timeZone: "UTC", weekday: "short" }).format(
    new Date(Date.UTC(2024, 0, weekday)),
  );
}

/** "tis & tors" / "Tue & Thu": the days a course runs, where space is tight. */
export function courseDaysShort(course: PublicCourse, locale: Locale) {
  return course.sessions.map((session) => weekdayShort(session.weekday, locale)).join(" & ");
}

/** When a course meets: enough to tell a single class from a round of weeks. */
export type CourseSchedule = Pick<PublicCourse, "startDate" | "weeks">;

/**
 * A course of one week is a single class (for example one between Christmas
 * and New Year). It is named by its date, never as "Tuesdays, starts …, 1
 * week", the same way the backend's emails and receipts name it.
 */
export function isSingleClass(course: Pick<PublicCourse, "weeks">) {
  return course.weeks === 1;
}

function capitalized(text: string) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** One session day of a course, and the language to name it in. */
export type SessionDayInput = {
  readonly locale: Locale;
  readonly session: Pick<CourseSession, "endTime" | "startTime" | "weekday">;
};

/**
 * What a session day is called inside a sentence: "tisdagar" for a course
 * that runs for weeks, "tisdag 29 december" for a single class.
 */
export function sessionDayName(course: CourseSchedule, opts: SessionDayInput) {
  if (!isSingleClass(course)) {
    return weekdayPlural(opts.session.weekday);
  }
  const date = firstSessionDate({ startDate: course.startDate, weekday: opts.session.weekday });
  return new Intl.DateTimeFormat(intlLocale[opts.locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    weekday: "long",
  }).format(new Date(`${date}T00:00:00Z`));
}

/**
 * A session day on one line: "Tisdagar 10:00–11:00" for a course that runs
 * for weeks, "Tisdag 29 december 18:00–19:15" for a single class.
 */
export function sessionDayLabel(course: CourseSchedule, opts: SessionDayInput) {
  return m.course_session_dated({
    day: capitalized(sessionDayName(course, opts)),
    end: opts.session.endTime,
    start: opts.session.startTime,
  });
}

/** One class: a session day on one of its dates (`YYYY-MM-DD`). */
export type ClassInput = {
  readonly date: string;
  readonly locale: Locale;
  readonly session: Pick<CourseSession, "endTime" | "startTime">;
};

/** "Tisdag 2 februari 10:00–11:00" / "Tuesday 2 February 10:00–11:00": one class on one line. */
export function classLabel(opts: ClassInput) {
  const day = new Intl.DateTimeFormat(intlLocale[opts.locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    weekday: "long",
  }).format(new Date(`${opts.date}T00:00:00Z`));
  return m.course_session_dated({
    day: capitalized(day),
    end: opts.session.endTime,
    start: opts.session.startTime,
  });
}

/** `2027-02-02` → "tis 2 feb." / "Tue 2 Feb": a class's day where space is tight. */
export function shortDate(date: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "tis 29 dec." / "Tue 29 Dec": a single class's day where space is tight. */
export function singleClassDaysShort(course: PublicCourse, locale: Locale) {
  return course.sessions
    .map((session) =>
      shortDate(
        firstSessionDate({ startDate: course.startDate, weekday: session.weekday }),
        locale,
      ),
    )
    .join(" & ");
}

/** "1 650 kr" / "SEK 1,650". */
export function priceLabel(amountSek: number, locale: Locale) {
  // Non-breaking spaces: a narrow line never leaves "kr" or "SEK" alone.
  return m
    .course_price({ amount: new Intl.NumberFormat(intlLocale[locale]).format(amountSek) })
    .replaceAll(" ", "\u00A0");
}

/** "1 gång i veckan" / "Twice a week". */
export function sessionsPerWeekLabel(count: number) {
  if (count === 1) {
    return m.course_sessions_per_week_1();
  }
  if (count === 2) {
    return m.course_sessions_per_week_2();
  }
  return m.course_sessions_per_week_n({ count });
}

const statusLabels = {
  closed: m.course_status_closed,
  full: m.course_status_full,
  open: m.course_status_open,
} as const satisfies Record<PublicCourseStatus, () => string>;

export function courseStatusLabel(status: PublicCourseStatus) {
  return statusLabels[status]();
}

const kindLabels = {
  mammatraning: m.course_kind_mammatraning,
  tjejtraning: m.course_kind_tjejtraning,
} as const satisfies Record<CourseKind, () => string>;

export function courseKindLabel(kind: CourseKind) {
  return kindLabels[kind]();
}

/** The cheapest way to book, for "från 960 kr" style teasers. */
export function lowestPrice(course: PublicCourse) {
  return course.prices.reduce<number | null>(
    (lowest, price) => (lowest === null || price.amountSek < lowest ? price.amountSek : lowest),
    null,
  );
}
