/**
 * Demo data for local backends and Vercel previews (`convex/seed.ts`), so
 * every feature has something to show: the courses, a seller for receipts,
 * and bookings in every state. Never seeded on production.
 *
 * Everyone here is made up. The personnummer are from Skatteverket's
 * published test numbers, adult women born 1988–1995: the open data set
 * "Testpersonnummer",
 * https://skatteverket.entryscape.net/rowstore/dataset/b4de7df7-63c0-4e7e-bb59-1f156a591763
 * (looked up 2026-12-16). Valid in form, never given to a real person. The
 * email addresses are at example.com, and the Swish number is the one
 * Swish's simulator (MSS) takes test payments to.
 */
import type { BookingDetails, ManualPaymentMethod } from "./bookings";
import type { CourseFields } from "./courseRules";
import { MALMO_MUAY_THAI, PLACEHOLDER_COURSES } from "./courses";
import type { PublicCourse } from "./courses";
import type { SupportedLocale } from "./i18n";
import { formatSwishNumber } from "./payment";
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

/** The courses the seed inserts: the placeholders the designs use, and a single class. */
export const DEMO_COURSES: ReadonlyArray<CourseFields> = [
  ...PLACEHOLDER_COURSES.map((course) => courseFields(course)),
  SINGLE_CLASS,
];

/**
 * The Swish number of Swish's simulator's test merchant (MSS): previews'
 * payment requests go to it with its public test certificate, and the
 * local fake Swish takes it too. No real money ever reaches it.
 */
export const SWISH_SIMULATOR_PAYEE = "1234679304";

/**
 * The seller on demo receipts. `000000-0000` passes the check digit and is
 * nobody's organisation number, and the Swish number is the simulator's
 * ({@link SWISH_SIMULATOR_PAYEE}), so nobody can pay a stranger from a
 * preview.
 */
export const DEMO_SELLER: Seller = {
  addressLines: ["Exempelgatan 1", "211 00 Malmö"],
  approvedForFSkatt: true,
  name: "Sofie Exempelsson (demo)",
  organisationNumber: "000000-0000",
  payment: { swishNumber: formatSwishNumber(SWISH_SIMULATOR_PAYEE) },
  vat: { registered: false },
};

/**
 * A demo booking's state, as its machine would have left it:
 *
 * - `paidBySwish`: paid with Swish the day it was made, with a receipt.
 * - `awaitingPayment`: its Swish request live as the seed runs (it runs out
 *   four minutes later, its places given back).
 * - `paymentFailed`: the payer said no in the Swish app.
 * - `expired`: nobody paid in time.
 * - `legacyInvoiced`: booked before Swish payments (`reserved`), its
 *   invoice from Sofie unpaid.
 * - `legacyPaid`: booked before Swish payments, marked paid by Sofie on a
 *   day, by bankgiro or Swish to her number.
 * - `cancelled`: booked before Swish payments, then cancelled by Sofie.
 */
type DemoBookingState =
  | { readonly kind: "awaitingPayment" }
  | { readonly kind: "cancelled" }
  | { readonly kind: "expired" }
  | { readonly kind: "legacyInvoiced" }
  | { readonly kind: "legacyPaid"; readonly paidOn: string; readonly via: ManualPaymentMethod }
  | { readonly kind: "paidBySwish" }
  | { readonly kind: "paymentFailed" };

export type DemoBooking = {
  /** `YYYY-MM-DD`: the day it was made (an `awaitingPayment` one is made as the seed runs). */
  readonly bookedOn: string;
  /** With an email (`<first>.<last>@example.com`), or none. */
  readonly contact: "email" | "none";
  readonly courseSlug: string;
  readonly details: BookingDetails;
  readonly firstName: string;
  readonly lastName: string;
  readonly locale: SupportedLocale;
  /** Twelve digits, from Skatteverket's test numbers. */
  readonly personalNumber: string;
  readonly sessionIds: ReadonlyArray<string>;
  readonly state: DemoBookingState;
};

const SWISH: DemoBookingState = { kind: "paidBySwish" };

function legacyPaid(paidOn: string, via: ManualPaymentMethod = "bankgiro"): DemoBookingState {
  return { kind: "legacyPaid", paidOn, via };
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
 * - the autumn mammaträning, from before Swish payments, is full and paid
 *   on both days (8 of 8), each marked paid by Sofie (most by bankgiro);
 * - the spring one has two places left on Tuesdays (6 of 8, one of them
 *   paying as the seed runs, until it runs out) and five on Thursdays: paid
 *   with Swish (with and without an email), one still invoiced from before,
 *   one whose payment was declined, and one cancelled;
 * - the women's course and the single class have a few each: paid without
 *   an email, a payment that ran out, and confirmations that bounced, are
 *   delayed or are being retried.
 *
 * Fewer than 30 in all: the site-wide limit in `bookings.start` counts rows
 * made in the last minute, and these all are right after a seed.
 */
export const DEMO_BOOKINGS: ReadonlyArray<DemoBooking> = [
  {
    bookedOn: "2026-10-12",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "5 månader", instagramHandle: "alva.testar" }),
    firstName: "Alva",
    lastName: "Testsson",
    locale: "sv",
    personalNumber: "198811012387",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-20"),
  },
  {
    bookedOn: "2026-10-13",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({
      babyAge: "3 månader",
      health: "Lätt magmuskeldelning (diastas) efter förlossningen.",
    }),
    firstName: "Bianca",
    lastName: "Provberg",
    locale: "sv",
    personalNumber: "198811052383",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-21"),
  },
  {
    bookedOn: "2026-10-13",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "7 months" }),
    firstName: "Chloe",
    lastName: "Sample",
    locale: "en",
    personalNumber: "198811092389",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-21", "swish"),
  },
  {
    bookedOn: "2026-10-15",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({
      babyAge: "4 månader",
      health: "Har ont i en handled, säg till om något bör undvikas.",
    }),
    firstName: "Disa",
    lastName: "Exempelgren",
    locale: "sv",
    personalNumber: "198811132383",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-23"),
  },
  {
    bookedOn: "2026-10-18",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "6 månader" }),
    firstName: "Ebba",
    lastName: "Demolin",
    locale: "sv",
    personalNumber: "198811172389",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-26"),
  },
  {
    bookedOn: "2026-10-19",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "2 månader", instagramHandle: "frida_prov" }),
    firstName: "Frida",
    lastName: "Låtsasdotter",
    locale: "sv",
    personalNumber: "198811212383",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-27"),
  },
  {
    bookedOn: "2026-10-22",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "8 månader" }),
    firstName: "Greta",
    lastName: "Testlund",
    locale: "sv",
    personalNumber: "198811252389",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-10-30", "swish"),
  },
  {
    bookedOn: "2026-10-25",
    contact: "email",
    courseSlug: AUTUMN,
    details: details({ babyAge: "5 månader" }),
    firstName: "Hedvig",
    lastName: "Provström",
    locale: "sv",
    personalNumber: "198811292385",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-11-02", "other"),
  },
  {
    bookedOn: "2026-11-28",
    contact: "email",
    courseSlug: SPRING,
    details: details({ babyAge: "3 månader", instagramHandle: "ida.exempel" }),
    firstName: "Ida",
    lastName: "Exempelqvist",
    locale: "sv",
    personalNumber: "199502012389",
    sessionIds: BOTH_DAYS,
    state: legacyPaid("2026-11-29"),
  },
  {
    bookedOn: "2026-11-30",
    contact: "email",
    courseSlug: SPRING,
    details: details({ babyAge: "4 months", instagramHandle: "julia.sample" }),
    firstName: "Julia",
    lastName: "Placeholder",
    locale: "en",
    personalNumber: "199502052385",
    sessionIds: BOTH_DAYS,
    state: SWISH,
  },
  {
    bookedOn: "2026-12-01",
    contact: "none",
    courseSlug: WOMEN,
    details: details({
      instagramHandle: "karin.demo",
    }),
    firstName: "Karin",
    lastName: "Demosson",
    locale: "sv",
    personalNumber: "199502092381",
    sessionIds: ["sun"],
    state: SWISH,
  },
  {
    bookedOn: "2026-12-02",
    contact: "email",
    courseSlug: SPRING,
    details: details({ babyAge: "6 månader" }),
    firstName: "Lova",
    lastName: "Testberg",
    locale: "sv",
    personalNumber: "199502132385",
    sessionIds: ["tue"],
    state: SWISH,
  },
  {
    bookedOn: "2026-12-05",
    contact: "email",
    courseSlug: SPRING,
    details: details({
      babyAge: "10 veckor",
      health: "Hade foglossning under graviditeten, känns mycket bättre nu.",
    }),
    firstName: "Maja",
    lastName: "Provdahl",
    locale: "sv",
    personalNumber: "199502172381",
    sessionIds: ["tue"],
    state: { kind: "legacyInvoiced" },
  },
  {
    bookedOn: "2026-12-06",
    contact: "email",
    courseSlug: SPRING,
    details: details({ babyAge: "5 månader" }),
    firstName: "Nora",
    lastName: "Exempelholm",
    locale: "sv",
    personalNumber: "199502212385",
    sessionIds: ["thu"],
    state: { kind: "cancelled" },
  },
  {
    bookedOn: "2026-12-08",
    contact: "none",
    courseSlug: SPRING,
    details: details({
      babyAge: "4 månader",
      instagramHandle: "olivia.testar",
    }),
    firstName: "Olivia",
    lastName: "Låtsasson",
    locale: "sv",
    personalNumber: "199502252381",
    sessionIds: BOTH_DAYS,
    state: SWISH,
  },
  {
    bookedOn: "2026-12-09",
    contact: "email",
    courseSlug: WOMEN,
    details: details({ health: "Opererade ena knät för några år sedan, inga besvär i dag." }),
    firstName: "Petra",
    lastName: "Demogård",
    locale: "sv",
    personalNumber: "199001072389",
    sessionIds: ["sun"],
    state: SWISH,
  },
  {
    bookedOn: "2026-12-10",
    contact: "email",
    courseSlug: SPRING,
    details: details({
      babyAge: "7 månader",
      health: "Planerat kejsarsnitt i maj, läkt och klar enligt barnmorskan.",
    }),
    firstName: "Rut",
    lastName: "Testander",
    locale: "sv",
    personalNumber: "199001122382",
    sessionIds: ["tue"],
    state: { kind: "awaitingPayment" },
  },
  {
    bookedOn: "2026-12-11",
    contact: "email",
    courseSlug: SINGLE_CLASS.slug,
    details: details({}),
    firstName: "Saga",
    lastName: "Provell",
    locale: "sv",
    personalNumber: "199001172387",
    sessionIds: ["tue"],
    state: SWISH,
  },
  {
    bookedOn: "2026-12-12",
    contact: "email",
    courseSlug: SPRING,
    details: details({ babyAge: "3 months" }),
    firstName: "Tilde",
    lastName: "Example",
    locale: "en",
    personalNumber: "199001212381",
    sessionIds: ["tue"],
    state: { kind: "paymentFailed" },
  },
  {
    bookedOn: "2026-12-13",
    contact: "none",
    courseSlug: WOMEN,
    details: details({ instagramHandle: "ulla_demo" }),
    firstName: "Ulla",
    lastName: "Exempelin",
    locale: "sv",
    personalNumber: "199001252387",
    sessionIds: ["sun"],
    state: { kind: "expired" },
  },
  {
    bookedOn: "2026-12-14",
    contact: "email",
    courseSlug: SINGLE_CLASS.slug,
    details: details({}),
    firstName: "Vera",
    lastName: "Sampleton",
    locale: "en",
    personalNumber: "199001292383",
    sessionIds: ["tue"],
    state: SWISH,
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
 * The demo bookings (by their place in `DEMO_BOOKINGS`, each paid with
 * Swish and with an email) whose confirmation didn't simply arrive, so the
 * admin shows a bounce to deal with, a delay, and one Resend is still being
 * asked to take (no next attempt is scheduled for it: it stays at 3 of 12).
 * Every other demo booking's confirmation, and each one Sofie marked paid's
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
