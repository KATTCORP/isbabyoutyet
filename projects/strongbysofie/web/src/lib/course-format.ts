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

/** "Kl. 10.00–11.00" style, from `HH:MM` strings. */
export function sessionTime(session: CourseSession) {
  return m.course_time({ end: session.endTime, start: session.startTime });
}

/** "19 januari 2027" / "19 January 2027". */
export function courseStartDate(course: PublicCourse, locale: Locale) {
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

/** "1 650 kr" / "SEK 1,650". */
export function priceLabel(amountSek: number, locale: Locale) {
  return m.course_price({ amount: new Intl.NumberFormat(intlLocale[locale]).format(amountSek) });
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
