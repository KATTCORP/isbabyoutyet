import {
  BABY_AGE_MAX_LENGTH,
  BOOKING_PROBLEMS,
  HEALTH_MAX_LENGTH,
} from "@strongbysofie/backend/src/bookingRules";
import type { BookingProblem, BookingRejection } from "@strongbysofie/backend/src/bookingRules";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { ConvexError } from "convex/values";
import { z } from "zod";

import { bookableCountsLabel } from "@/lib/bookings";
import { sessionDayName } from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * Where the booking form shows each reason a booking can't be made
 * (`BookingProblem`), whether the form found it itself with `checkBooking`
 * or `bookings.start` answered it. Messages never repeat what was typed.
 */

/** The booking form field a problem belongs to, or `root` for the booking as a whole. */
export type BookingErrorField =
  | "babyAge"
  | "city"
  | "email"
  | "firstName"
  | "health"
  | "instagramHandle"
  | "lastName"
  | "personalNumber"
  | "postalCode"
  | "root"
  | "sessionIds"
  | "street";

/** One message to show on the booking form. */
export type BookingFieldError = {
  readonly field: BookingErrorField;
  readonly message: string;
};

/** What the messages name: the course, the days that filled up, and the language. */
export type BookingProblemContext = {
  readonly course: Pick<PublicCourse, "prices" | "sessions" | "startDate" | "weeks">;
  /** `BookingRejection.fullSessionIds`; empty unless a day filled up. */
  readonly fullSessionIds: ReadonlyArray<string>;
  readonly locale: Locale;
};

/** "tisdagar och torsdagar": the days of the course that just filled up. */
function fullDays(context: BookingProblemContext) {
  const names = context.course.sessions
    .filter((session) => context.fullSessionIds.includes(session.id))
    .map((session) => sessionDayName(context.course, { locale: context.locale, session }));
  return new Intl.ListFormat(context.locale, { type: "conjunction" }).format(names);
}

const problemErrors = {
  ADDRESS_CITY_INVALID: () => ({ field: "city", message: m.book_validation_city() }),
  ADDRESS_POSTAL_CODE_INVALID: () => ({
    field: "postalCode",
    message: m.book_validation_postal_code(),
  }),
  ADDRESS_STREET_INVALID: () => ({ field: "street", message: m.book_validation_street() }),
  BABY_AGE_TOO_LONG: () => ({
    field: "babyAge",
    message: m.book_validation_too_long({ max: BABY_AGE_MAX_LENGTH }),
  }),
  BUSY: () => ({ field: "root", message: m.book_problem_busy() }),
  CONFIRMATION_NOT_SENT: () => ({
    field: "root",
    message: m.book_problem_confirmation_not_sent({ email: CONTACT_EMAIL }),
  }),
  COURSE_NOT_FOUND: () => ({ field: "root", message: m.book_problem_course_not_open() }),
  COURSE_NOT_OPEN: () => ({ field: "root", message: m.book_problem_course_not_open() }),
  EMAIL_INVALID: () => ({ field: "email", message: m.book_validation_email() }),
  FIRST_NAME_INVALID: () => ({ field: "firstName", message: m.book_validation_first_name() }),
  HEALTH_TOO_LONG: () => ({
    field: "health",
    message: m.book_validation_too_long({ max: HEALTH_MAX_LENGTH }),
  }),
  INSTAGRAM_INVALID: () => ({ field: "instagramHandle", message: m.book_validation_instagram() }),
  LAST_NAME_INVALID: () => ({ field: "lastName", message: m.book_validation_last_name() }),
  PERSONAL_NUMBER_INVALID: () => ({
    field: "personalNumber",
    message: m.book_validation_personal_number(),
  }),
  PRICE_MISSING: (context) => ({
    field: "sessionIds",
    message: m.book_total_unavailable({
      options: bookableCountsLabel(context.course.prices, context.locale),
    }),
  }),
  SESSION_DUPLICATE: () => ({ field: "sessionIds", message: m.book_problem_sessions() }),
  SESSION_FULL: (context) => ({
    field: "sessionIds",
    message: m.book_problem_session_full({ days: fullDays(context) }),
  }),
  SESSION_UNKNOWN: () => ({ field: "sessionIds", message: m.book_problem_sessions() }),
  SESSIONS_EMPTY: () => ({ field: "sessionIds", message: m.book_validation_days() }),
  TOO_MANY_ATTEMPTS: () => ({ field: "root", message: m.book_problem_too_many_attempts() }),
} as const satisfies Record<BookingProblem, (context: BookingProblemContext) => BookingFieldError>;

/** The form messages for a list of problems, one per field: the first problem wins. */
export function bookingFieldErrors(
  problems: ReadonlyArray<BookingProblem>,
  context: BookingProblemContext,
): ReadonlyArray<BookingFieldError> {
  const errors: ReadonlyArray<BookingFieldError> = problems.map((problem) =>
    problemErrors[problem](context),
  );
  return errors.filter(
    (candidate, index) => errors.findIndex((other) => other.field === candidate.field) === index,
  );
}

const rejectionData = z.object({
  code: z.literal("BOOKING_REJECTED"),
  fullSessionIds: z.array(z.string()),
  problems: z.array(z.enum(BOOKING_PROBLEMS)),
});

/** What a failed `bookings.start` threw, if it was a `BOOKING_REJECTED`; `null` for any other error. */
export function bookingRejection(error: Error): BookingRejection | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = rejectionData.safeParse(error.data);
  return parsed.success ? parsed.data : null;
}
