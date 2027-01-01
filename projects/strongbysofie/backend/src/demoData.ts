/**
 * Demo data for local backends and Vercel previews (`convex/seed.ts`), so
 * every feature has something to show: the courses, a seller for receipts,
 * and bookings in every state. Never seeded on production.
 *
 * Everyone here is made up, and the email addresses are at example.com.
 */
import type { BookingDetails, PaymentMethod } from "./bookings";
import type { CourseFields } from "./courseRules";
import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "./courses";
import type { PublicCourse } from "./courses";
import type { SupportedLocale } from "./i18n";
import type { Seller } from "./seller";

/** A public course as an admin would have entered it: no id, no counted `spotsLeft`. */
function courseFields(course: PublicCourse): CourseFields {
  return {
    kind: course.kind,
    prices: [...course.prices],
    sessions: course.sessions.map((session) => ({
      endTime: session.endTime,
      id: session.id,
      note: session.note,
      startTime: session.startTime,
      weekday: session.weekday,
    })),
    slug: course.slug,
    spotsPerSession: course.spotsPerSession,
    startDate: course.startDate,
    status: course.status,
    summary: course.summary,
    title: course.title,
    venue: course.venue,
    weeks: course.weeks,
  };
}

/**
 * A single class, which is a course of one week with one session day: the
 * kind Sofie runs between Christmas and New Year.
 */
const SINGLE_CLASS: CourseFields = {
  kind: "tjejtraning",
  prices: [{ amountSek: 150, sessionsPerWeek: 1 }],
  sessions: [{ endTime: "19:15", id: "tue", note: null, startTime: "18:00", weekday: 2 }],
  slug: "mellandagspass-2026",
  spotsPerSession: 12,
  startDate: "2026-12-29",
  status: "open",
  summary: {
    en: "One sweaty hour between Christmas and New Year, for everyone who wants to move after all the food. No experience needed! 🎄 This class is your own time, so you come to it without your baby. 💛",
    sv: "En svettig timme i mellandagarna, för alla som vill röra på sig efter julmaten. Inga förkunskaper krävs! 🎄 Det här passet är din egen stund, så dit kommer du utan bebis. 💛",
  },
  title: { en: "Between-the-holidays class", sv: "Mellandagspass" },
  venue: MALMO_MUAY_THAI,
  weeks: 1,
};

/**
 * A round that is coming up and already full: Sofie marked it `full`, so
 * the home page, its share image and the booking page show a full course
 * that hasn't started yet (the autumn round's dates have passed).
 */
const FULL_EVENING_ROUND: CourseFields = {
  kind: "tjejtraning",
  prices: [{ amountSek: 1299, sessionsPerWeek: 1 }],
  sessions: [{ endTime: "19:45", id: "wed", note: null, startTime: "18:30", weekday: 3 }],
  slug: "tjejpasset-kvall-2027",
  spotsPerSession: 12,
  startDate: "2027-02-03",
  status: "full",
  summary: {
    en: "Ten Wednesday evenings of muay thai after work, at a good pace and with lots of laughs. Full this time, but get in touch and I'll put you on the list! 💛",
    sv: "Tio onsdagskvällar med thaiboxning efter jobbet, i bra tempo och med mycket skratt. Fullt den här gången, men hör av dig så sätter jag upp dig på listan! 💛",
  },
  title: { en: "Women's muay thai, evenings", sv: "Tjejpasset kväll" },
  venue: MALMO_MUAY_THAI,
  weeks: 10,
};

/**
 * A single class Sofie never got round to publishing, whose date has
 * passed and nobody is booked on: the admin suggests deleting it.
 */
const PAST_DRAFT: CourseFields = {
  ...SINGLE_CLASS,
  sessions: [{ endTime: "11:15", id: "sat", note: null, startTime: "10:00", weekday: 6 }],
  slug: "luciapass-2026",
  startDate: "2026-12-12",
  status: "draft",
  summary: {
    en: "A cosy morning class the day before Lucia, with coffee and saffron buns afterwards. No experience needed! 💛",
    sv: "Ett mysigt morgonpass dagen före Lucia, med kaffe och lussebullar efteråt. Inga förkunskaper krävs! 💛",
  },
  title: { en: "Lucia class", sv: "Luciapass" },
};

/**
 * The courses the seed inserts: the placeholders the designs use, a single
 * class, a full round to come, and a draft whose date has passed.
 */
export const DEMO_COURSES: ReadonlyArray<CourseFields> = [
  ...PLACEHOLDER_COURSES.map((course) => courseFields(course)),
  SINGLE_CLASS,
  FULL_EVENING_ROUND,
  PAST_DRAFT,
];

/**
 * The seller on demo receipts. `000000-0000` passes the check digit and is
 * nobody's organisation number; bankgiro `000-0000` likewise is nobody's,
 * and the Swish number is a mobile from the range PTS reserves for fiction,
 * so nobody can pay a stranger by following a preview's instructions.
 */
export const DEMO_SELLER: Seller = {
  addressLines: ["Exempelgatan 1", "211 00 Malmö"],
  approvedForFSkatt: true,
  name: "Sofie Exempelsson (demo)",
  organisationNumber: "000000-0000",
  payment: { bankgiro: "000-0000", swish: "070-174 06 99", termsDays: 10 },
  // VAT-registered at 6%, as Sofie's training is, so previews show the
  // price's VAT note and receipts carry the VAT in their amounts.
  vat: { ratePercent: 6, registered: true },
};

/**
 * Where the demo seller's own receipt numbers got to before the site took
 * over the series, as Sofie's had: the demo bookings' receipts carry on
 * from it, `2026-062` to `2026-072`, so "mark as paid" suggests `2026-073`.
 * The one let in for free takes no number.
 */
export const DEMO_RECEIPTS_BY_HAND = { next: 62, year: 2026 } as const satisfies {
  next: number;
  year: number;
};

/** A demo booking's state: unpaid, paid on a day in a way, let in for free on a day, or cancelled. */
type DemoBookingState =
  | { readonly kind: "booked" }
  | { readonly kind: "cancelled" }
  | { readonly kind: "free"; readonly on: string }
  | { readonly kind: "paid"; readonly method: PaymentMethod; readonly paidOn: string };

export type DemoBooking = {
  /** `YYYY-MM-DD`: the day it was made. */
  readonly bookedOn: string;
  readonly courseSlug: string;
  readonly details: BookingDetails;
  readonly firstName: string;
  readonly lastName: string;
  readonly locale: SupportedLocale;
  /** E.164, from the range PTS reserves for fiction; `null` when not given. */
  readonly phone: string | null;
  readonly sessionIds: ReadonlyArray<string>;
  readonly state: DemoBookingState;
};

const BOOKED: DemoBookingState = { kind: "booked" };

function paid(paidOn: string, method: PaymentMethod = "bankgiro"): DemoBookingState {
  return { kind: "paid", method, paidOn };
}

function details(overrides: Partial<BookingDetails>): BookingDetails {
  return {
    babyAge: null,
    health: "",
    instagramHandle: null,
    ...overrides,
  };
}

const AUTUMN = "mammatraning-host-2026";
const SPRING = "mammatraning-var-2027";
const WOMEN = "tjejtraning-var-2027";
const BOTH_DAYS = ["tue", "thu"];

/**
 * In the order they were made, paid ones in the order they were paid, so
 * receipt numbers follow the dates:
 *
 * - the autumn mammaträning is full and paid on both days (8 of 8);
 * - the spring one has one place left on Tuesdays (7 of 8) and five on
 *   Thursdays, with paid, unpaid, one let in for free and one cancelled
 *   booking;
 * - the women's course and the single class have a few each.
 *
 * Fewer than 30 in all: the site-wide limit in `bookings.start` counts rows
 * made in the last minute, and these all are right after a seed.
 */
export const DEMO_BOOKINGS: ReadonlyArray<DemoBooking> = [
  {
    bookedOn: "2026-10-12",
    courseSlug: AUTUMN,
    details: details({ babyAge: "5 månader", instagramHandle: "alva.testar" }),
    firstName: "Alva",
    lastName: "Testsson",
    locale: "sv",
    phone: "+46701740605",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-20"),
  },
  {
    bookedOn: "2026-10-13",
    courseSlug: AUTUMN,
    details: details({
      babyAge: "3 månader",
      health: "Lätt magmuskeldelning (diastas) efter förlossningen.",
    }),
    firstName: "Bianca",
    lastName: "Provberg",
    locale: "sv",
    phone: "+46701740612",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-21"),
  },
  {
    bookedOn: "2026-10-13",
    courseSlug: AUTUMN,
    details: details({ babyAge: "7 months" }),
    firstName: "Chloe",
    lastName: "Sample",
    locale: "en",
    phone: null,
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-21", "swish"),
  },
  {
    bookedOn: "2026-10-15",
    courseSlug: AUTUMN,
    details: details({
      babyAge: "4 månader",
      health: "Har ont i en handled, säg till om något bör undvikas.",
    }),
    firstName: "Disa",
    lastName: "Exempelgren",
    locale: "sv",
    phone: "+46701740623",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-23"),
  },
  {
    bookedOn: "2026-10-18",
    courseSlug: AUTUMN,
    details: details({ babyAge: "6 månader" }),
    firstName: "Ebba",
    lastName: "Demolin",
    locale: "sv",
    phone: null,
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-26"),
  },
  {
    bookedOn: "2026-10-19",
    courseSlug: AUTUMN,
    details: details({ babyAge: "2 månader", instagramHandle: "frida_prov" }),
    firstName: "Frida",
    lastName: "Låtsasdotter",
    locale: "sv",
    phone: "+46701740631",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-27"),
  },
  {
    bookedOn: "2026-10-22",
    courseSlug: AUTUMN,
    details: details({ babyAge: "8 månader" }),
    firstName: "Greta",
    lastName: "Testlund",
    locale: "sv",
    phone: null,
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-30", "swish"),
  },
  {
    bookedOn: "2026-10-25",
    courseSlug: AUTUMN,
    details: details({ babyAge: "5 månader" }),
    firstName: "Hedvig",
    lastName: "Provström",
    locale: "sv",
    phone: "+46701740644",
    sessionIds: BOTH_DAYS,
    state: paid("2026-11-02"),
  },
  {
    bookedOn: "2026-11-28",
    courseSlug: SPRING,
    details: details({ babyAge: "3 månader", instagramHandle: "ida.exempel" }),
    firstName: "Ida",
    lastName: "Exempelqvist",
    locale: "sv",
    phone: "+46701740608",
    sessionIds: BOTH_DAYS,
    state: paid("2026-12-04"),
  },
  {
    bookedOn: "2026-11-30",
    courseSlug: SPRING,
    details: details({ babyAge: "4 months", instagramHandle: "julia.sample" }),
    firstName: "Julia",
    lastName: "Placeholder",
    locale: "en",
    phone: null,
    sessionIds: BOTH_DAYS,
    state: paid("2026-12-07", "swish"),
  },
  {
    bookedOn: "2026-12-01",
    courseSlug: WOMEN,
    details: details({
      instagramHandle: "karin.demo",
    }),
    firstName: "Karin",
    lastName: "Demosson",
    locale: "sv",
    phone: "+46701740657",
    sessionIds: ["sun"],
    state: paid("2026-12-08"),
  },
  {
    bookedOn: "2026-12-02",
    courseSlug: SPRING,
    details: details({ babyAge: "6 månader" }),
    firstName: "Lova",
    lastName: "Testberg",
    locale: "sv",
    phone: null,
    sessionIds: ["tue"],
    // Let in for free ("Släpp in gratis"): no receipt.
    state: { kind: "free", on: "2026-12-09" },
  },
  {
    bookedOn: "2026-12-05",
    courseSlug: SPRING,
    details: details({
      babyAge: "10 veckor",
      health: "Hade foglossning under graviditeten, känns mycket bättre nu.",
    }),
    firstName: "Maja",
    lastName: "Provdahl",
    locale: "sv",
    phone: "+46701740616",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-06",
    courseSlug: SPRING,
    details: details({ babyAge: "5 månader" }),
    firstName: "Nora",
    lastName: "Exempelholm",
    locale: "sv",
    phone: null,
    sessionIds: ["thu"],
    state: { kind: "cancelled" },
  },
  {
    bookedOn: "2026-12-08",
    courseSlug: SPRING,
    details: details({
      babyAge: "4 månader",
      instagramHandle: "olivia.testar",
    }),
    firstName: "Olivia",
    lastName: "Låtsasson",
    locale: "sv",
    phone: "+46701740662",
    sessionIds: BOTH_DAYS,
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-09",
    courseSlug: WOMEN,
    details: details({ health: "Opererade ena knät för några år sedan, inga besvär i dag." }),
    firstName: "Petra",
    lastName: "Demogård",
    locale: "sv",
    phone: "+46701740671",
    sessionIds: ["sun"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-10",
    courseSlug: SPRING,
    details: details({
      babyAge: "7 månader",
      health: "Planerat kejsarsnitt i maj, läkt och klar enligt barnmorskan.",
    }),
    firstName: "Rut",
    lastName: "Testander",
    locale: "sv",
    phone: null,
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-11",
    courseSlug: SINGLE_CLASS.slug,
    details: details({}),
    firstName: "Saga",
    lastName: "Provell",
    locale: "sv",
    phone: "+46701740638",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-12",
    courseSlug: SPRING,
    details: details({ babyAge: "3 months" }),
    firstName: "Tilde",
    lastName: "Example",
    locale: "en",
    phone: null,
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-13",
    courseSlug: WOMEN,
    details: details({ instagramHandle: "ulla_demo" }),
    firstName: "Ulla",
    lastName: "Exempelin",
    locale: "sv",
    phone: "+46701740685",
    sessionIds: ["sun"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-14",
    courseSlug: SINGLE_CLASS.slug,
    details: details({}),
    firstName: "Vera",
    lastName: "Sampleton",
    locale: "en",
    phone: null,
    sessionIds: ["tue"],
    state: BOOKED,
  },
];

/** How a demo booking's confirmation fared, when not simply delivered. */
export type DemoConfirmationTrouble = {
  /** Attempts made: 3 shows "försöker igen (3/12)". */
  readonly attempts: number;
  readonly problem: string | null;
  readonly status: "bounced" | "delivery_delayed" | "retrying";
};

/**
 * The demo bookings (by their place in `DEMO_BOOKINGS`) whose confirmation
 * didn't simply arrive, so the admin shows a bounce to deal with, a delay,
 * and one Resend is still being asked to take (no next attempt is
 * scheduled for it: it stays at 3 of 8). Every other demo booking's confirmation, and each paid one's
 * receipt, reads as delivered; Sofie's notifications too.
 */
export const DEMO_CONFIRMATION_TROUBLE: ReadonlyMap<number, DemoConfirmationTrouble> = new Map([
  [
    15,
    {
      attempts: 1,
      problem: "Permanent/General: The email account that you tried to reach does not exist.",
      status: "bounced",
    },
  ],
  [
    17,
    {
      attempts: 3,
      problem: "Resend rejected the message (503): internal_server_error: Service unavailable",
      status: "retrying",
    },
  ],
  [20, { attempts: 1, problem: null, status: "delivery_delayed" }],
]);
