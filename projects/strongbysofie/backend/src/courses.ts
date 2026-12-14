/**
 * What the public site shows about a course. The web app renders these; the
 * Convex `courses` table stores them (admins edit them behind the login).
 */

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
  readonly id: string;
  readonly kind: CourseKind;
  /** Cheapest first, one entry per number of session days you can book. */
  readonly prices: ReadonlyArray<CoursePrice>;
  readonly sessions: ReadonlyArray<CourseSession>;
  readonly slug: string;
  /** `YYYY-MM-DD`, the first session. */
  readonly startDate: string;
  readonly status: PublicCourseStatus;
  /** One or two sentences in Sofie's voice. */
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
 * Sofie enters real ones. Dates, the tjejträning schedule and its price are
 * invented.
 */
export const PLACEHOLDER_COURSES: ReadonlyArray<PublicCourse> = [
  {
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
        startTime: "10:00",
        weekday: 4,
      },
    ],
    slug: "mammatraning-var-2027",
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
        startTime: "10:30",
        weekday: 7,
      },
    ],
    slug: "tjejtraning-var-2027",
    startDate: "2027-01-17",
    status: "open",
    summary: {
      en: "Twelve sweaty, fun Sundays of proper muay thai at a higher pace. We train hard, grow together and build a really lovely crew of women along the way! 🔥",
      sv: "Tolv svettiga, roliga söndagar med vanlig thaiboxning i högre tempo. Vi tränar hårt, utvecklas tillsammans och bygger en riktigt härlig tjejgrupp längs vägen! 🔥",
    },
    title: { en: "Women's muay thai, spring", sv: "Tjejpasset vår" },
    venue: MALMO_MUAY_THAI,
    weeks: 12,
  },
  {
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
        startTime: "10:00",
        weekday: 2,
      },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
    slug: "mammatraning-host-2026",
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
