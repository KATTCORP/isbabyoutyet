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
 * email addresses are at example.com.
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

/** The courses the seed inserts: the placeholders the designs use, and a single class. */
export const DEMO_COURSES: ReadonlyArray<CourseFields> = [
  ...PLACEHOLDER_COURSES.map((course) => courseFields(course)),
  SINGLE_CLASS,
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
  vat: { registered: false },
};

/** A demo booking's state: unpaid, paid on a day in a way, or cancelled. */
type DemoBookingState =
  | { readonly kind: "booked" }
  | { readonly kind: "cancelled" }
  | { readonly kind: "paid"; readonly method: PaymentMethod; readonly paidOn: string };

export type DemoBooking = {
  /** `YYYY-MM-DD`: the day it was made. */
  readonly bookedOn: string;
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
 *   Thursdays, with paid, unpaid and one cancelled booking;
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
    personalNumber: "198811012387",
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
    personalNumber: "198811052383",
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
    personalNumber: "198811092389",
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
    personalNumber: "198811132383",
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
    personalNumber: "198811172389",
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
    personalNumber: "198811212383",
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
    personalNumber: "198811252389",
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
    personalNumber: "198811292385",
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
    personalNumber: "199502012389",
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
    personalNumber: "199502052385",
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
    personalNumber: "199502092381",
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
    personalNumber: "199502132385",
    sessionIds: ["tue"],
    state: paid("2026-12-09"),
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
    personalNumber: "199502172381",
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
    personalNumber: "199502212385",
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
    personalNumber: "199502252381",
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
    personalNumber: "199001072389",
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
    personalNumber: "199001122382",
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
    personalNumber: "199001172387",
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
    personalNumber: "199001212381",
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
    personalNumber: "199001252387",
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
    personalNumber: "199001292383",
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

/** A class the demo cancelled, as `classCancellations.cancel` would have taken it. */
export type DemoCancelledClass = {
  /** `YYYY-MM-DD`: the day she cancelled it (at midday). */
  readonly cancelledOn: string;
  readonly courseSlug: string;
  /** `YYYY-MM-DD`: one of the course's dates for `sessionId`. */
  readonly date: string;
  /** How an email didn't simply arrive, by the full name of whom it was for. */
  readonly emailTrouble: ReadonlyMap<string, DemoConfirmationTrouble>;
  readonly message: string;
  readonly reason: string;
  readonly sessionId: string;
};

/**
 * A class Sofie cancelled on the spring mammaträning (its third Tuesday),
 * emailing everyone booked on it with a message, so the admin's class list
 * has a cancelled class whose emails stand in every way and the booking
 * pages and calendars have one to show.
 */
export const DEMO_CANCELLED_CLASS: DemoCancelledClass = {
  cancelledOn: "2026-12-17",
  courseSlug: SPRING,
  date: "2027-02-02",
  emailTrouble: new Map<string, DemoConfirmationTrouble>([
    [
      "Maja Provdahl",
      {
        attempts: 1,
        problem: "Permanent/General: The email account that you tried to reach does not exist.",
        status: "bounced",
      },
    ],
    ["Olivia Låtsasson", { attempts: 1, problem: null, status: "delivery_delayed" }],
    [
      "Rut Testander",
      {
        attempts: 2,
        problem: "Resend rejected the message (429): rate_limit_exceeded: Too many requests",
        status: "retrying",
      },
    ],
  ]),
  message: "Vi ses på torsdag i stället, då kör vi extra mycket mittsar! 🥊",
  reason: "Jag är tyvärr sjuk och vill inte smitta någon 🤒",
  sessionId: "tue",
};
