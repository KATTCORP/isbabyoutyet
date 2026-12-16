/**
 * Demo data for local backends and Vercel previews (`convex/seed.ts`), so
 * every feature has something to show: the courses, a seller for receipts,
 * and bookings in every state. Never seeded on production.
 *
 * Everyone here is made up. The personnummer are from Skatteverket's
 * published test numbers (the "Testpersonnummer" open data set, which starts
 * at 18900101-9802): valid in form, never given to a real person. The phone
 * numbers are from the range PTS reserves for fiction (070-174 06 05 to 99),
 * and the email addresses are at example.com.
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
 * nobody's organisation number.
 */
export const DEMO_SELLER: Seller = {
  addressLines: ["Exempelgatan 1", "211 00 Malmö"],
  approvedForFSkatt: true,
  name: "Sofie Exempelsson (demo)",
  organisationNumber: "000000-0000",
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
  readonly locale: SupportedLocale;
  readonly name: string;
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
    experience: "new",
    instagramHandle: null,
    joinGroupChat: false,
    note: "",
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
    details: details({ babyAge: "5 månader", instagramHandle: "alva.testar", joinGroupChat: true }),
    locale: "sv",
    name: "Alva Testsson",
    personalNumber: "189001019802",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-20"),
  },
  {
    bookedOn: "2026-10-13",
    courseSlug: AUTUMN,
    details: details({ babyAge: "3 månader", experience: "some" }),
    locale: "sv",
    name: "Bianca Provberg",
    personalNumber: "189001029819",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-21"),
  },
  {
    bookedOn: "2026-10-13",
    courseSlug: AUTUMN,
    details: details({ babyAge: "7 months", joinGroupChat: true }),
    locale: "en",
    name: "Chloe Sample",
    personalNumber: "189001039800",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-21", "swish"),
  },
  {
    bookedOn: "2026-10-15",
    courseSlug: AUTUMN,
    details: details({
      babyAge: "4 månader",
      note: "Har ont i en handled, säg till om något bör undvikas.",
    }),
    locale: "sv",
    name: "Disa Exempelgren",
    personalNumber: "189001049817",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-23"),
  },
  {
    bookedOn: "2026-10-18",
    courseSlug: AUTUMN,
    details: details({ babyAge: "6 månader", experience: "experienced" }),
    locale: "sv",
    name: "Ebba Demolin",
    personalNumber: "189001059808",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-26"),
  },
  {
    bookedOn: "2026-10-19",
    courseSlug: AUTUMN,
    details: details({ babyAge: "2 månader", instagramHandle: "frida_prov", joinGroupChat: true }),
    locale: "sv",
    name: "Frida Låtsasdotter",
    personalNumber: "189001069815",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-27"),
  },
  {
    bookedOn: "2026-10-22",
    courseSlug: AUTUMN,
    details: details({ babyAge: "8 månader" }),
    locale: "sv",
    name: "Greta Testlund",
    personalNumber: "189001079806",
    sessionIds: BOTH_DAYS,
    state: paid("2026-10-30", "swish"),
  },
  {
    bookedOn: "2026-10-25",
    courseSlug: AUTUMN,
    details: details({ babyAge: "5 månader", experience: "some" }),
    locale: "sv",
    name: "Hedvig Provström",
    personalNumber: "189001089813",
    sessionIds: BOTH_DAYS,
    state: paid("2026-11-02"),
  },
  {
    bookedOn: "2026-11-28",
    courseSlug: SPRING,
    details: details({ babyAge: "3 månader", instagramHandle: "ida.exempel", joinGroupChat: true }),
    locale: "sv",
    name: "Ida Exempelqvist",
    personalNumber: "189001099804",
    sessionIds: BOTH_DAYS,
    state: paid("2026-12-04"),
  },
  {
    bookedOn: "2026-11-30",
    courseSlug: SPRING,
    details: details({ babyAge: "4 months", experience: "some", joinGroupChat: true }),
    locale: "en",
    name: "Julia Placeholder",
    personalNumber: "189001109819",
    sessionIds: BOTH_DAYS,
    state: paid("2026-12-07", "swish"),
  },
  {
    bookedOn: "2026-12-01",
    courseSlug: WOMEN,
    details: details({
      experience: "experienced",
      instagramHandle: "karin.demo",
      joinGroupChat: true,
    }),
    locale: "sv",
    name: "Karin Demosson",
    personalNumber: "189001119800",
    sessionIds: ["sun"],
    state: paid("2026-12-08"),
  },
  {
    bookedOn: "2026-12-02",
    courseSlug: SPRING,
    details: details({ babyAge: "6 månader" }),
    locale: "sv",
    name: "Lova Testberg",
    personalNumber: "189001129817",
    sessionIds: ["tue"],
    state: paid("2026-12-09"),
  },
  {
    bookedOn: "2026-12-05",
    courseSlug: SPRING,
    details: details({ babyAge: "10 veckor", note: "Kan jag ta med storasyskon någon gång?" }),
    locale: "sv",
    name: "Maja Provdahl",
    personalNumber: "189001139808",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-06",
    courseSlug: SPRING,
    details: details({ babyAge: "5 månader", joinGroupChat: true }),
    locale: "sv",
    name: "Nora Exempelholm",
    personalNumber: "189001149815",
    sessionIds: ["thu"],
    state: { kind: "cancelled" },
  },
  {
    bookedOn: "2026-12-08",
    courseSlug: SPRING,
    details: details({
      babyAge: "4 månader",
      experience: "some",
      instagramHandle: "olivia.testar",
    }),
    locale: "sv",
    name: "Olivia Låtsasson",
    personalNumber: "189001159806",
    sessionIds: BOTH_DAYS,
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-09",
    courseSlug: WOMEN,
    details: details({ note: "Har tränat lite kickboxning förut." }),
    locale: "sv",
    name: "Petra Demogård",
    personalNumber: "189001169813",
    sessionIds: ["sun"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-10",
    courseSlug: SPRING,
    details: details({ babyAge: "7 månader" }),
    locale: "sv",
    name: "Rut Testander",
    personalNumber: "189001179804",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-11",
    courseSlug: SINGLE_CLASS.slug,
    details: details({ experience: "some", joinGroupChat: true }),
    locale: "sv",
    name: "Saga Provell",
    personalNumber: "189001189811",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-12",
    courseSlug: SPRING,
    details: details({ babyAge: "3 months" }),
    locale: "en",
    name: "Tilde Example",
    personalNumber: "189001199802",
    sessionIds: ["tue"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-13",
    courseSlug: WOMEN,
    details: details({ experience: "new", instagramHandle: "ulla_demo", joinGroupChat: true }),
    locale: "sv",
    name: "Ulla Exempelin",
    personalNumber: "189001209817",
    sessionIds: ["sun"],
    state: BOOKED,
  },
  {
    bookedOn: "2026-12-14",
    courseSlug: SINGLE_CLASS.slug,
    details: details({}),
    locale: "en",
    name: "Vera Sampleton",
    personalNumber: "189001219808",
    sessionIds: ["tue"],
    state: BOOKED,
  },
];
