/**
 * What the public site shows about a course. The web app renders these; the
 * Convex `courses` table stores them (admins edit them behind the login).
 */

import type { SupportedLocale } from "./i18n";

/** Text in both site languages. */
export type Localized = {
  readonly en: string;
  readonly sv: string;
};

export type CourseKind = "mammatraning" | "tjejtraning";

/**
 * `open` takes bookings, `full` is shown but not bookable, `closed` is shown
 * as finished. Drafts never reach the public site.
 */
export type PublicCourseStatus = "open" | "full" | "closed";

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const WEEKDAYS_PLURAL = {
  en: ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"],
  sv: ["Måndagar", "Tisdagar", "Onsdagar", "Torsdagar", "Fredagar", "Lördagar", "Söndagar"],
} as const satisfies Record<SupportedLocale, ReadonlyArray<string>>;

/** A session day as the emails and receipts name it: "Tisdagar", "Tuesdays". */
export function weekdayPlural(locale: SupportedLocale, weekday: Weekday) {
  return WEEKDAYS_PLURAL[locale][weekday - 1] ?? "";
}

/** A course's first session and one of the weekdays it meets. */
export type FirstSessionInput = {
  /** `YYYY-MM-DD`. */
  readonly startDate: string;
  readonly weekday: Weekday;
};

/**
 * The first date (`YYYY-MM-DD`) on or after `startDate` that falls on
 * `weekday`: when a session day first meets. A one-week course (a single
 * class) is named by this date instead of by "Tuesdays".
 */
export function firstSessionDate(opts: FirstSessionInput) {
  const start = new Date(`${opts.startDate}T00:00:00Z`);
  // `getUTCDay` counts from Sunday = 0; ISO weekdays from Monday = 1.
  const startWeekday = start.getUTCDay() === 0 ? 7 : start.getUTCDay();
  start.setUTCDate(start.getUTCDate() + ((opts.weekday - startWeekday + 7) % 7));
  return start.toISOString().slice(0, 10);
}

/** A session day's classes: when it first meets and for how many weeks. */
export type ClassDatesInput = FirstSessionInput & {
  readonly weeks: number;
};

/**
 * Every date (`YYYY-MM-DD`) a session day meets: its first, then each week
 * after, `weeks` in all. A single class has one.
 */
export function classDates(opts: ClassDatesInput) {
  const first = new Date(`${firstSessionDate(opts)}T00:00:00Z`);
  return Array.from({ length: Math.max(0, opts.weeks) }, (_, week) => {
    const date = new Date(first);
    date.setUTCDate(first.getUTCDate() + week * 7);
    return date.toISOString().slice(0, 10);
  });
}

/**
 * One class Sofie cancelled: a session day on one of its dates, with the
 * reason she gave. The reason is public: the site, the calendars and the
 * email say it.
 */
export type CancelledClass = {
  /** When she cancelled it (ms): the calendar's `LAST-MODIFIED`. */
  readonly cancelledAt: number;
  /** `YYYY-MM-DD`, Europe/Stockholm. */
  readonly date: string;
  readonly reason: string;
  readonly sessionId: string;
};

/** The longest reason for a cancelled class, once trimmed: a line or two. */
export const CANCEL_REASON_MAX_LENGTH = 300;

/** The longest message to the people booked on a cancelled class, once trimmed. */
export const CANCEL_MESSAGE_MAX_LENGTH = 1000;

/** A course's schedule, and the classes of it Sofie cancelled. */
export type CancelledSchedule = {
  readonly cancelledClasses: ReadonlyArray<Pick<CancelledClass, "date" | "sessionId">>;
  readonly startDate: string;
  readonly weeks: number;
};

/**
 * Whether every class of a session day is cancelled: such a day can't be
 * booked (`bookings.start`'s `SESSION_CANCELLED`, and the booking form
 * says so), and a booking with only such days has nothing left to pay for.
 * In practice a single class whose one class is cancelled.
 */
export function everyClassCancelled(
  course: CancelledSchedule,
  session: Pick<CourseSession, "id" | "weekday">,
) {
  return classDates({
    startDate: course.startDate,
    weekday: session.weekday,
    weeks: course.weeks,
  }).every((date) =>
    course.cancelledClasses.some((cls) => cls.sessionId === session.id && cls.date === date),
  );
}

/** One weekday a course meets. Participants book one or more of them. */
export type CourseSession = {
  readonly endTime: string;
  readonly id: string;
  /** For example "Mums only" on Tuesdays. */
  readonly note: Localized | null;
  /** 24-hour `HH:MM`, Europe/Stockholm. */
  readonly startTime: string;
  readonly weekday: Weekday;
};

/** A session day on the public site: with the places still free on it. */
export type PublicCourseSession = CourseSession & {
  /**
   * `spotsPerSession` minus the bookings on this day that are `booked` or
   * `paid`, never below zero. `null` when the course has no limit.
   */
  readonly spotsLeft: number | null;
};

/** The price for booking this many session days per week, in whole kronor. */
export type CoursePrice = {
  readonly amountSek: number;
  readonly sessionsPerWeek: number;
};

export type CourseVenue = {
  readonly address: string;
  readonly city: string;
  readonly name: string;
};

export type PublicCourse = {
  /**
   * The classes Sofie cancelled, earliest first: only those that are still
   * one of the course's dates (an edit that moved the dates leaves the rest out).
   */
  readonly cancelledClasses: ReadonlyArray<CancelledClass>;
  readonly id: string;
  readonly kind: CourseKind;
  /** Cheapest first, one entry per number of session days you can book. */
  readonly prices: ReadonlyArray<CoursePrice>;
  readonly sessions: ReadonlyArray<PublicCourseSession>;
  readonly slug: string;
  /**
   * How many participants each session day takes: "8 on Tuesdays, 8 on
   * Thursdays", counted per day. `null` means no limit.
   */
  readonly spotsPerSession: number | null;
  /** `YYYY-MM-DD`, the first session. */
  readonly startDate: string;
  readonly status: PublicCourseStatus;
  /**
   * A few sentences in Sofie's voice. For tjejträning it says, kindly, that
   * the class is without babies; at mammaträning they are welcome.
   */
  readonly summary: Localized;
  readonly title: Localized;
  readonly venue: CourseVenue;
  readonly weeks: number;
};

export const MALMO_MUAY_THAI: CourseVenue = {
  address: "Barkgatan 9",
  city: "Malmö",
  name: "Malmö Muay Thai",
};

/**
 * Placeholder courses for local dev, previews and the design variants until
 * Sofie enters real ones. Dates, the tjejträning schedule, its price and
 * every number of spots are invented. The seed (`convex/seed.ts`) stores
 * them without `spotsLeft`, which the backend counts from bookings.
 */
export const PLACEHOLDER_COURSES: ReadonlyArray<PublicCourse> = [
  {
    cancelledClasses: [],
    id: "placeholder-mamma-spring",
    kind: "mammatraning",
    prices: [
      { amountSek: 960, sessionsPerWeek: 1 },
      { amountSek: 1650, sessionsPerWeek: 2 },
    ],
    sessions: [
      {
        endTime: "11:00",
        id: "tue",
        note: { en: "Mums only", sv: "Bara mammor" },
        spotsLeft: 1,
        startTime: "10:00",
        weekday: 2,
      },
      {
        endTime: "11:00",
        id: "thu",
        note: {
          en: "Dads who've trained with us before are welcome too",
          sv: "Pappor som varit med tidigare är också välkomna",
        },
        spotsLeft: 5,
        startTime: "10:00",
        weekday: 4,
      },
    ],
    slug: "mammatraning-var-2027",
    spotsPerSession: 8,
    startDate: "2027-01-19",
    status: "open",
    summary: {
      en: "Six weeks of muay thai basics, strength and conditioning, with room for life with a baby exactly as it is. Babies are always welcome! 💕",
      sv: "Sex veckor med grunderna i thaiboxning, styrka och kondition, med plats för livet med bebis precis som det är. Bebisar är alltid välkomna! 💕",
    },
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    venue: MALMO_MUAY_THAI,
    weeks: 6,
  },
  {
    cancelledClasses: [],
    id: "placeholder-tjej-spring",
    kind: "tjejtraning",
    prices: [{ amountSek: 1299, sessionsPerWeek: 1 }],
    sessions: [
      {
        endTime: "11:45",
        id: "sun",
        note: {
          en: "Week 13 is kept free as a reserve week",
          sv: "Vecka 13 är reservvecka om något pass behöver ställas in",
        },
        spotsLeft: 11,
        startTime: "10:30",
        weekday: 7,
      },
    ],
    slug: "tjejtraning-var-2027",
    spotsPerSession: 14,
    startDate: "2027-01-17",
    status: "open",
    summary: {
      en: "Twelve sweaty, fun Sundays of proper muay thai at a higher pace. We train hard, grow together and build a really lovely crew of women along the way! 🔥 This class is your own time, so you come to it without your baby. 💛",
      sv: "Tolv svettiga, roliga söndagar med vanlig thaiboxning i högre tempo. Vi tränar hårt, utvecklas tillsammans och bygger en riktigt härlig tjejgrupp längs vägen! 🔥 Tjejpasset är din egen stund, så dit kommer du utan bebis. 💛",
    },
    title: { en: "Women's muay thai, spring", sv: "Tjejpasset vår" },
    venue: MALMO_MUAY_THAI,
    weeks: 12,
  },
  {
    cancelledClasses: [],
    id: "placeholder-mamma-winter",
    kind: "mammatraning",
    prices: [
      { amountSek: 960, sessionsPerWeek: 1 },
      { amountSek: 1650, sessionsPerWeek: 2 },
    ],
    sessions: [
      {
        endTime: "11:00",
        id: "tue",
        note: { en: "Mums only", sv: "Bara mammor" },
        spotsLeft: 0,
        startTime: "10:00",
        weekday: 2,
      },
      { endTime: "11:00", id: "thu", note: null, spotsLeft: 0, startTime: "10:00", weekday: 4 },
    ],
    slug: "mammatraning-host-2026",
    spotsPerSession: 8,
    startDate: "2026-11-10",
    status: "full",
    summary: {
      en: "The last round of the year! Fully booked, but get in touch and I'll put you on the list for next time. 💛",
      sv: "Årets sista omgång! Fullbokad, men hör av dig så sätter jag upp dig till nästa gång. 💛",
    },
    title: { en: "Postnatal training, autumn", sv: "Mammaträning höst" },
    venue: MALMO_MUAY_THAI,
    weeks: 6,
  },
];
