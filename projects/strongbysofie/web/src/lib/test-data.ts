import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { Seller } from "@strongbysofie/backend/src/seller";

import { blankCourseFormValues, firstDateOn } from "@/lib/course-form";
import type { CourseFormValues } from "@/lib/course-form";

/**
 * Made-up values for the "🧪 Fyll i testdata" buttons, which only exist
 * where `hasDemoLogin` is on (local dev and previews, never production).
 * The buttons load this module when they are pressed, so production never
 * fetches it.
 *
 * Nobody here is real: the personnummer is a test number (see
 * `TEST_PERSONAL_NUMBER`) and the email address is at example.com, which
 * delivers to no one.
 */

/**
 * An adult's personnummer for test bookings (a woman born 1 January 1990),
 * from Skatteverket's published test numbers, so it is never anyone's:
 * the open data set "Testpersonnummer",
 * https://skatteverket.entryscape.net/rowstore/dataset/b4de7df7-63c0-4e7e-bb59-1f156a591763
 * (looked up 2026-12-16). Its check digit holds, so it books like a real one.
 */
const TEST_PERSONAL_NUMBER = "19900101-2385";

/** What a test booking types into the booking form, apart from its days. */
export type TestBooking = {
  readonly babyAge: string;
  readonly city: string;
  readonly email: string;
  readonly firstName: string;
  readonly health: string;
  readonly instagramHandle: string;
  readonly lastName: string;
  readonly personalNumber: string;
  readonly postalCode: string;
  readonly street: string;
};

/**
 * A participant numbered `suffix`, so one test booking after another has
 * its own name and address and stays under the limit of three bookings per
 * email address in ten minutes.
 */
export function testBooking(suffix: number): TestBooking {
  return {
    babyAge: "5 månader",
    city: "Malmö",
    email: `test.testsson.${suffix}@example.com`,
    firstName: "Test",
    health: "Testbokning. Lite ont i ena axeln sedan förlossningen.",
    instagramHandle: "test.tranar",
    lastName: `Testsson ${suffix}`,
    personalNumber: TEST_PERSONAL_NUMBER,
    postalCode: "211 00",
    street: `Exempelgatan ${suffix}`,
  };
}

/** A number for {@link testBooking}, new on (almost) every press. */
export function testSuffix() {
  return 100 + Math.floor(Math.random() * 900);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * A realistic round to create: six weeks of mammaträning on Tuesdays and
 * Thursdays, eight places a day, starting on the first Tuesday at least
 * three weeks after `now`, open for booking so it can be booked at once.
 */
export function testCourseFormValues(now: number): CourseFormValues {
  const blank = blankCourseFormValues({ format: "round", venue: MALMO_MUAY_THAI });
  const [tuesday] = blank.sessions;
  const earliest = new Date(now + 21 * DAY_MS).toISOString().slice(0, 10);
  return {
    ...blank,
    prices: blank.prices.map((price, index) => ["960", "1650"][index] ?? price),
    sessions: tuesday
      ? [
          { ...tuesday, noteSv: "Bara mammor" },
          { ...tuesday, id: `${tuesday.id}-thu`, weekday: 4 },
        ]
      : [],
    spotsPerSession: "8",
    startDate: firstDateOn(earliest, [2]),
    status: "open",
    summarySv:
      "Sex veckor med grunderna i thaiboxning, styrka och kondition. Bebisar är alltid välkomna! 💕 (Testkurs.)",
    titleSv: "Testkurs mammaträning",
  };
}

/**
 * The demo seller, as the seed saves it: `000000-0000` is nobody's
 * organisation number, bankgiro `000-0000` nobody's bankgiro, and the Swish
 * number a mobile from the range PTS keeps for fiction.
 */
export const TEST_SELLER: Seller = {
  addressLines: ["Exempelgatan 1", "211 00 Malmö"],
  approvedForFSkatt: true,
  name: "Sofie Exempelsson (demo)",
  organisationNumber: "000000-0000",
  payment: { bankgiro: "000-0000", swish: "070-174 06 99", termsDays: 10 },
  vat: { registered: false },
};
