import type { PublicCourse, Weekday } from "@strongbysofie/backend/src/courses";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const weekdayNames = {
  1: m.weekday_1,
  2: m.weekday_2,
  3: m.weekday_3,
  4: m.weekday_4,
  5: m.weekday_5,
  6: m.weekday_6,
  7: m.weekday_7,
} as const satisfies Record<Weekday, () => string>;

/** "tis" / "Tue": the weekday cut to three letters, to set huge on a course card. */
export function weekdayShort(weekday: Weekday) {
  return weekdayNames[weekday]().slice(0, 3);
}

const intlLocale = {
  en: "en-GB",
  sv: "sv-SE",
} as const satisfies Record<Locale, string>;

export type DayAndMonth = {
  readonly day: string;
  /** "jan" / "Jan": short, so it fits under the day in the hero ticket. */
  readonly month: string;
};

/** The start date split in two, so the day can be set as a big numeral. */
export function startDayAndMonth(course: PublicCourse, locale: Locale): DayAndMonth {
  const date = new Date(`${course.startDate}T00:00:00Z`);
  return {
    day: String(date.getUTCDate()),
    month: new Intl.DateTimeFormat(intlLocale[locale], { month: "short", timeZone: "UTC" })
      .format(date)
      .replace(".", ""),
  };
}

const statusOrder = {
  closed: 2,
  full: 1,
  open: 0,
} as const satisfies Record<PublicCourse["status"], number>;

/** Bookable courses first, then full ones, then finished; start order within each. */
export function bookableFirst(courses: ReadonlyArray<PublicCourse>) {
  return courses.toSorted((a, b) => statusOrder[a.status] - statusOrder[b.status]);
}

/** The course the hero points at: the next open mammaträning, else the next open course. */
export function nextOpenCourse(courses: ReadonlyArray<PublicCourse>) {
  const open = courses.filter((course) => course.status === "open");
  return open.find((course) => course.kind === "mammatraning") ?? open[0] ?? null;
}
