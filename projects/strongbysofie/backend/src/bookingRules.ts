/**
 * What makes a booking request valid, shared by `bookings.start` (which
 * enforces it) and the booking form (which can check it before sending).
 * The price always comes from the course, never from the request.
 */
import { fullName } from "./bookings";
import type {
  BookingConfirmation,
  BookingDetails,
  BookingParticipant,
  ParticipantContact,
  PostalAddress,
} from "./bookings";
import { hasEnded } from "./courseRules";
import type { CourseFields } from "./courseRules";
import { normalizePersonalNumber } from "./personalNumber";

/**
 * Why a booking can't be made. The booking form shows each as a message.
 * `bookings.start` adds the four that need the database: `PAYMENT_NOT_SET_UP`,
 * `SESSION_FULL`, `TOO_MANY_ATTEMPTS` and `BUSY`.
 */
export const BOOKING_PROBLEMS = [
  "ADDRESS_CITY_INVALID",
  "ADDRESS_POSTAL_CODE_INVALID",
  "ADDRESS_STREET_INVALID",
  "BABY_AGE_TOO_LONG",
  "BUSY",
  "COURSE_ENDED",
  "COURSE_NOT_FOUND",
  "COURSE_NOT_OPEN",
  "EMAIL_INVALID",
  "FIRST_NAME_INVALID",
  "HEALTH_TOO_LONG",
  "INSTAGRAM_INVALID",
  "LAST_NAME_INVALID",
  "PAYMENT_NOT_SET_UP",
  "PERSONAL_NUMBER_INVALID",
  "PRICE_MISSING",
  "SESSION_DUPLICATE",
  "SESSION_FULL",
  "SESSION_UNKNOWN",
  "SESSIONS_EMPTY",
  "TOO_MANY_ATTEMPTS",
] as const;

export type BookingProblem = (typeof BOOKING_PROBLEMS)[number];

/** Why `bookings.start` didn't book: every reason, for the form to show. */
export type BookingRejection = {
  code: "BOOKING_REJECTED";
  /** The chosen session days with no place left; empty unless `problems` has `SESSION_FULL`. */
  fullSessionIds: Array<string>;
  problems: Array<BookingProblem>;
};

/**
 * What `bookings.start` answers: the booking, or why there is none. A
 * rejection is an answer, not an error: nothing is thrown for it, so it
 * never reaches Sentry as one.
 */
export type BookingStartResult =
  | { booking: BookingConfirmation; outcome: "booked" }
  | BookingRejected;

/** `bookings.start`'s answer when it didn't book. */
export type BookingRejected = { outcome: "rejected"; rejection: BookingRejection };

/** The most characters a first name, or a last name, may have once trimmed. */
export const NAME_PART_MAX_LENGTH = 60;
export const HEALTH_MAX_LENGTH = 2000;
export const BABY_AGE_MAX_LENGTH = 60;
export const STREET_MAX_LENGTH = 100;
export const CITY_MAX_LENGTH = 60;
const EMAIL_MAX_LENGTH = 254;

/** The part of a course a booking is checked against. */
export type BookableCourse = Pick<
  CourseFields,
  "kind" | "prices" | "sessions" | "startDate" | "status" | "weeks"
>;

/** What the booking form sends (`bookings.start` args, minus course and locale). */
export type BookingRequest = {
  readonly details: BookingDetails;
  readonly participant: BookingParticipant;
  readonly sessionIds: ReadonlyArray<string>;
};

/** A participant who passed, normalized, with the full name stored next to its parts. */
export type AcceptedParticipant = BookingParticipant & {
  /** "First Last": what emails, the receipt and admin show. */
  readonly name: string;
};

/** A request that passed: normalized participant and details, and the course's price. */
export type AcceptedBooking = {
  readonly amountSek: number;
  readonly details: BookingDetails;
  /** `personalNumber` is twelve digits here, not yet encrypted. */
  readonly participant: AcceptedParticipant;
  readonly sessionIds: ReadonlyArray<string>;
  readonly sessionsPerWeek: number;
};

export type BookingCheck =
  | { readonly booking: AcceptedBooking; readonly ok: true }
  | { readonly ok: false; readonly problems: ReadonlyArray<BookingProblem> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed and lowercased, or `null` when it can't be an address. */
export function normalizeEmail(input: string) {
  const email = input.trim().toLowerCase();
  return email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email) ? email : null;
}

/** A contact as stored (its email normalized), or `null` when the email given can't be an address. */
function normalizeContact(contact: ParticipantContact): ParticipantContact | null {
  if (contact.kind === "none") {
    return contact;
  }
  const email = normalizeEmail(contact.email);
  return email === null ? null : { email, kind: "email" };
}

const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

/** The handle without `@`; `null` for an empty field; `undefined` when it can't be a handle. */
export function normalizeInstagramHandle(input: string | null) {
  const handle = (input ?? "").trim().replace(/^@/, "");
  if (handle.length === 0) {
    return null;
  }
  return INSTAGRAM_PATTERN.test(handle) ? handle : undefined;
}

const POSTAL_CODE = /^([1-9]\d{2})(\d{2})$/;

/** A Swedish postal code as `NNN NN`, or `null`. Accepts `21134` and `211 34`. */
export function normalizePostalCode(input: string) {
  const match = POSTAL_CODE.exec(input.replaceAll(/\s/g, ""));
  return match ? `${match[1]} ${match[2]}` : null;
}

function collapseWhitespace(value: string) {
  return value.trim().replaceAll(/\s+/g, " ");
}

function isNamePart(value: string) {
  return value.length > 0 && value.length <= NAME_PART_MAX_LENGTH;
}

type AddressCheck = {
  readonly address: PostalAddress | null;
  readonly problems: ReadonlyArray<BookingProblem>;
};

function checkAddress(input: PostalAddress): AddressCheck {
  const problems: Array<BookingProblem> = [];
  const street = collapseWhitespace(input.street);
  if (street.length < 2 || street.length > STREET_MAX_LENGTH) {
    problems.push("ADDRESS_STREET_INVALID");
  }
  const postalCode = normalizePostalCode(input.postalCode);
  if (postalCode === null) {
    problems.push("ADDRESS_POSTAL_CODE_INVALID");
  }
  const city = collapseWhitespace(input.city);
  if (city.length === 0 || city.length > CITY_MAX_LENGTH) {
    problems.push("ADDRESS_CITY_INVALID");
  }
  const address = postalCode === null ? null : { city, postalCode, street };
  return { address: problems.length === 0 ? address : null, problems };
}

function sessionProblems(course: BookableCourse, sessionIds: ReadonlyArray<string>) {
  const problems: Array<BookingProblem> = [];
  if (sessionIds.length === 0) {
    problems.push("SESSIONS_EMPTY");
  }
  if (new Set(sessionIds).size !== sessionIds.length) {
    problems.push("SESSION_DUPLICATE");
  }
  const known = new Set(course.sessions.map((session) => session.id));
  if (sessionIds.some((id) => !known.has(id))) {
    problems.push("SESSION_UNKNOWN");
  }
  return problems;
}

/** A booking request, the course it is for, and the day it is made. */
export type BookingCheckInput = {
  /** `null` when the course doesn't exist or was deleted. */
  readonly course: BookableCourse | null;
  readonly request: BookingRequest;
  /** `YYYY-MM-DD` in Stockholm, for whether the course is over and for reading the personnummer. */
  readonly today: string;
};

/**
 * Checks a request against its course. Problems come in a stable order.
 * The email is optional (`contact` `none`), but must be an address when
 * given. Places left, the Swish number and rate limits need the database,
 * so `bookings.start` adds `PAYMENT_NOT_SET_UP`, `SESSION_FULL`,
 * `TOO_MANY_ATTEMPTS` and `BUSY` itself.
 */
export function checkBooking(input: BookingCheckInput): BookingCheck {
  const { course, request } = input;
  if (course === null) {
    return { ok: false, problems: ["COURSE_NOT_FOUND"] };
  }
  const problems: Array<BookingProblem> = [];
  if (course.status !== "open") {
    problems.push("COURSE_NOT_OPEN");
  } else if (hasEnded({ course, today: input.today })) {
    // Its last class has passed, though Sofie never marked it closed. A
    // round that has started but not ended stays bookable (late joiners).
    problems.push("COURSE_ENDED");
  }
  problems.push(...sessionProblems(course, request.sessionIds));
  const sessionsPerWeek = request.sessionIds.length;
  const price = course.prices.find((candidate) => candidate.sessionsPerWeek === sessionsPerWeek);
  if (sessionsPerWeek > 0 && price === undefined) {
    problems.push("PRICE_MISSING");
  }

  const firstName = collapseWhitespace(request.participant.firstName);
  if (!isNamePart(firstName)) {
    problems.push("FIRST_NAME_INVALID");
  }
  const lastName = collapseWhitespace(request.participant.lastName);
  if (!isNamePart(lastName)) {
    problems.push("LAST_NAME_INVALID");
  }
  const contact = normalizeContact(request.participant.contact);
  if (contact === null) {
    problems.push("EMAIL_INVALID");
  }
  const personalNumber = normalizePersonalNumber({
    input: request.participant.personalNumber,
    today: input.today,
  });
  if (personalNumber === null) {
    problems.push("PERSONAL_NUMBER_INVALID");
  }
  const addressCheck = checkAddress(request.participant.address);
  problems.push(...addressCheck.problems);

  const health = request.details.health.trim();
  if (health.length > HEALTH_MAX_LENGTH) {
    problems.push("HEALTH_TOO_LONG");
  }
  const babyAgeInput = course.kind === "mammatraning" ? (request.details.babyAge ?? "").trim() : "";
  if (babyAgeInput.length > BABY_AGE_MAX_LENGTH) {
    problems.push("BABY_AGE_TOO_LONG");
  }
  const instagramHandle = normalizeInstagramHandle(request.details.instagramHandle);
  if (instagramHandle === undefined) {
    problems.push("INSTAGRAM_INVALID");
  }

  if (
    problems.length > 0 ||
    price === undefined ||
    contact === null ||
    personalNumber === null ||
    addressCheck.address === null ||
    instagramHandle === undefined
  ) {
    return { ok: false, problems };
  }
  return {
    booking: {
      amountSek: price.amountSek,
      details: {
        babyAge: babyAgeInput.length > 0 ? babyAgeInput : null,
        health,
        instagramHandle,
      },
      participant: {
        address: addressCheck.address,
        contact,
        firstName,
        lastName,
        name: fullName({ firstName, lastName }),
        personalNumber,
      },
      sessionIds: [...request.sessionIds],
      sessionsPerWeek,
    },
    ok: true,
  };
}
