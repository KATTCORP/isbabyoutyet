import type {
  CourseKind,
  PublicCourse,
  PublicCourseStatus,
} from "@strongbysofie/backend/src/courses";

import { lowestPrice } from "@/lib/course-format";
import type { Locale } from "@/paraglide/runtime";

/** Course questions the page asks more than once: what's next, what's cheapest, what goes first. */

const intlLocale = {
  en: "en-GB",
  sv: "sv-SE",
} as const satisfies Record<Locale, string>;

/** Bookable rounds first, then the full ones, then what is over. */
const statusOrder = {
  closed: 2,
  full: 1,
  open: 0,
} as const satisfies Record<PublicCourseStatus, number>;

export function coursesInBookingOrder(courses: ReadonlyArray<PublicCourse>) {
  return courses.toSorted(
    (a, b) =>
      statusOrder[a.status] - statusOrder[b.status] || a.startDate.localeCompare(b.startDate),
  );
}

/**
 * The round the hero teases: the first open mammaträning (the page speaks to
 * new mums), or failing that the first open course of any kind.
 */
export function nextOpenCourse(courses: ReadonlyArray<PublicCourse>) {
  const open = coursesInBookingOrder(courses).filter((course) => course.status === "open");
  return open.find((course) => course.kind === "mammatraning") ?? open[0] ?? null;
}

type KindPrice = {
  readonly amountSek: number;
  readonly kind: CourseKind;
};

/** The cheapest way into each kind of course that isn't over, for "från 960 kr". */
export function lowestPriceByKind(courses: ReadonlyArray<PublicCourse>): ReadonlyArray<KindPrice> {
  const lowest = new Map<CourseKind, number>();
  for (const course of courses) {
    const price = course.status === "closed" ? null : lowestPrice(course);
    const current = lowest.get(course.kind);
    if (price !== null && (current === undefined || price < current)) {
      lowest.set(course.kind, price);
    }
  }
  return Array.from(lowest, (entry): KindPrice => ({
    amountSek: entry[1],
    kind: entry[0],
  })).toSorted((a, b) => a.kind.localeCompare(b.kind));
}

type DateDisc = {
  readonly day: string;
  readonly month: string;
};

/** "19" and "jan.": a start date split for a round date badge. */
export function startDateDisc(course: PublicCourse, locale: Locale): DateDisc {
  const date = new Date(`${course.startDate}T00:00:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intlLocale[locale], { ...options, timeZone: "UTC" }).format(date);
  return { day: part({ day: "numeric" }), month: part({ month: "short" }) };
}
