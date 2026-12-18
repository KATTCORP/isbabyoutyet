/**
 * The booking contract shared by the Convex functions (`convex/bookings.ts`)
 * and the web app's booking and admin pages. See the backend README's
 * Bookings section for the whole flow.
 */
import type { ConfirmationPhase } from "./emailDeliveries";
import type { CourseKind, CourseSession, CourseVenue, Localized } from "./courses";

/**
 * Where a booking is, as the admin pages list it (the booking machine's
 * states, `convex/bookingMachine.ts`, read for Sofie):
 *
 * - `paying`: a Swish payment request is live (`requestingPayment`,
 *   `awaitingPayment`); its places are held until it runs out.
 * - `unpaid`: Swish ended the request unpaid, or nobody paid in time
 *   (`paymentFailed`, `expired`); its places are free, and the participant
 *   may try again from the booking's page.
 * - `paid`: paid (through Swish, or marked by an admin for an invoiced
 *   booking), with a receipt; keeps its places. Final.
 * - `cancelled`: Sofie cancelled it; its places are free again. Final.
 * - `invoiced` (legacy `reserved`): booked before payments went through
 *   Swish; its places held while Sofie invoices it by hand and marks it
 *   paid (`bookings.markPaid`).
 */
export type BookingStatus = "cancelled" | "invoiced" | "paid" | "paying" | "unpaid";

/** How the money of an invoiced (legacy) booking came, as an admin picks it when marking it paid. */
export type ManualPaymentMethod = "bankgiro" | "swish" | "other";

/**
 * How the participant hears from Sofie: an email address (lowercased once
 * stored), or none. Without one, the booking's own page is where they see
 * it confirmed and its receipt, and where they may give one later.
 */
export type ParticipantContact =
  | { readonly email: string; readonly kind: "email" }
  | { readonly kind: "none" };

/** Where the invoice goes. Admin-only once stored. */
export type PostalAddress = {
  readonly city: string;
  /** As typed (`21134`, `211 34`); stored as `NNN NN`. */
  readonly postalCode: string;
  readonly street: string;
};

/** Who is booking, as the form sends it. */
export type BookingParticipant = {
  readonly address: PostalAddress;
  /** An email address as typed, or none (the form's email field left empty). */
  readonly contact: ParticipantContact;
  /** "Förnamn": 1–60 characters once trimmed; stored with single spaces. */
  readonly firstName: string;
  /** "Efternamn": 1–60 characters once trimmed; stored with single spaces. */
  readonly lastName: string;
  /**
   * A Swedish personnummer as typed (`YYYYMMDD-NNNN`, `YYYYMMDDNNNN`,
   * `YYMMDD-NNNN`, `YYMMDDNNNN`), for the invoice. Stored encrypted, as
   * twelve digits, and only admins read it back.
   */
  readonly personalNumber: string;
};

/**
 * A participant's name in its two parts, as the admin API answers them:
 * `null` for a row booked when the form asked for one "För- och efternamn"
 * (it has only the full `name`). See the backend README's Schema changes.
 */
export type ParticipantNameParts = {
  readonly firstName: string | null;
  readonly lastName: string | null;
};

/**
 * A stored participant's name parts: as the form asked for them, or
 * `fullOnly` for a (legacy) booking made when it asked for one "För- och
 * efternamn", whose full name is never split by guessing.
 */
export type StoredNameParts =
  | { readonly firstName: string; readonly kind: "firstAndLast"; readonly lastName: string }
  | { readonly kind: "fullOnly" };

/** A stored participant's first and last name, or `null` for each a legacy row lacks. */
export function participantNamePartsFromStored(stored: StoredNameParts): ParticipantNameParts {
  return stored.kind === "firstAndLast"
    ? { firstName: stored.firstName, lastName: stored.lastName }
    : { firstName: null, lastName: null };
}

/** The full name stored and shown everywhere: "First Last". */
export function fullName(parts: { readonly firstName: string; readonly lastName: string }) {
  return `${parts.firstName} ${parts.lastName}`;
}

/** The questions of Sofie's booking form after who is booking and which days. */
export type BookingDetails = {
  /** "Hur gammal är bebis vid kursstart?": mammaträning only; dropped for other kinds. */
  readonly babyAge: string | null;
  /**
   * "Hälsa och skador": earlier injuries, complications from pregnancy or
   * birth, anything Sofie should know. May be empty.
   */
  readonly health: string;
  /**
   * Without the `@`. Given means Sofie adds them to the round's Instagram
   * group chat; `null` means they have no handle or didn't give one.
   */
  readonly instagramHandle: string | null;
};

/**
 * What `bookings.start` answers, once: the booking it made, waiting to be
 * paid with Swish. The form goes straight to its page with the token, which
 * shows the payment live. Never the personnummer or the address.
 */
export type BookingConfirmation = {
  /**
   * The key to the booking's own page, `/booking/<accessToken>`
   * (`accessToken.ts`). Answered here once and written into the
   * participant's emails; whoever holds it sees the booking.
   */
  readonly accessToken: string;
  /** From the course's price for `sessionsPerWeek`, in whole kronor. */
  readonly amountSek: number;
  readonly course: {
    readonly id: string;
    readonly kind: CourseKind;
    readonly slug: string;
    /** `YYYY-MM-DD`. */
    readonly startDate: string;
    readonly title: Localized;
    readonly venue: CourseVenue;
    readonly weeks: number;
  };
  /** As stored: the full name ("First Last") with single spaces, the email lowercased. */
  readonly participant: { readonly contact: ParticipantContact; readonly name: string };
  /** Six characters, e.g. `K7QXMP`: what to quote to Sofie. */
  readonly reference: string;
  /** The session days booked, in the order chosen. */
  readonly sessions: Array<CourseSession>;
  /** How many session days were booked; the amount is the course's price for it. */
  readonly sessionsPerWeek: number;
  readonly status: "paying";
};

/** Unambiguous characters for booking references (no 0/O, 1/I). */
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** How long a booking reference is: about a billion of them, plenty for a small business. */
export const BOOKING_REFERENCE_LENGTH = 6;

/**
 * A booking reference (six characters, e.g. `K7QXMP`) from as many random
 * bytes. It only has to be easy to read out and type on a bank transfer;
 * `bookings.start` checks it isn't taken. The alphabet has 32 characters, so
 * the low five bits of each byte pick one without bias.
 */
export function bookingReferenceFromBytes(bytes: Uint8Array) {
  if (bytes.length !== BOOKING_REFERENCE_LENGTH) {
    throw new Error(`A booking reference needs exactly ${BOOKING_REFERENCE_LENGTH} random bytes`);
  }
  return [...bytes].map((byte) => REFERENCE_ALPHABET.charAt(byte % 32)).join("");
}

/**
 * Why the booking's page can't offer to pay again: the course has since
 * closed, ended or filled up, or Sofie has no Swish number saved.
 */
export type RetryProblem =
  | "COURSE_ENDED"
  | "COURSE_NOT_OPEN"
  | "PAYMENT_NOT_SET_UP"
  | "SESSION_FULL";

/** Whether the booking's page offers to pay again (`bookings.retryPayment`). */
export type RetryOffer =
  | { readonly kind: "available" }
  | { readonly kind: "unavailable"; readonly problem: RetryProblem };

/**
 * Where a booking is, as its own page shows it (the booking machine's
 * state, `convex/bookingMachine.ts`, with only what the page needs):
 *
 * - `startingPayment`: the Swish request is being sent.
 * - `awaitingPayment`: Swish has it; `token` opens it in the Swish app (a
 *   `swish://` link on a phone, a QR code elsewhere) until `expiresAt` (ms).
 * - `paymentFailed`: the payer said no (`declined`), or Swish ended it
 *   (`error`); `retry` says whether they may try again.
 * - `expired`: nobody paid in time; `retry` as above.
 * - `paid`: paid, with its receipt's number and day. "Du är bokad!"
 * - `invoiced` (legacy `reserved`): booked before Swish payments; Sofie
 *   invoices it by hand.
 * - `cancelled`: Sofie cancelled it.
 */
export type BookingPageState =
  | { readonly kind: "startingPayment" }
  | { readonly expiresAt: number; readonly kind: "awaitingPayment"; readonly token: string }
  | {
      readonly kind: "paymentFailed";
      readonly reason: "declined" | "error";
      readonly retry: RetryOffer;
    }
  | { readonly kind: "expired"; readonly retry: RetryOffer }
  | { readonly kind: "paid"; readonly paidOn: string; readonly receiptNumber: string }
  | { readonly kind: "invoiced" }
  | { readonly kind: "cancelled" };

/**
 * Who booked, as the page shows it: the name, and the email with where its
 * latest confirmation stands (`ConfirmationPhase`; `unknown` while none has
 * been sent: before payment, or a booking from before they were rows), or
 * none given.
 */
export type BookingPageParticipant = {
  readonly contact:
    | { readonly confirmation: ConfirmationPhase; readonly email: string; readonly kind: "email" }
    | { readonly kind: "none" };
  readonly name: string;
};

/**
 * A booking as its own page shows it (`bookings.byToken`): what was booked
 * and where it stands. The name and email, but never the personnummer or
 * the address.
 */
export type BookingView = Omit<BookingConfirmation, "accessToken" | "participant" | "status"> & {
  /**
   * Whether the page offers to give an email (`bookings.giveEmail`): when
   * none was given, or when its latest confirmation didn't arrive because of
   * the address (`undelivered`). Never for a cancelled booking.
   */
  readonly canGiveEmail: boolean;
  readonly participant: BookingPageParticipant;
  readonly state: BookingPageState;
};

/** Why `bookings.giveEmail` didn't take the address. */
export type GiveEmailProblem = "EMAIL_INVALID" | "NOT_FOUND" | "NOT_NEEDED" | "TOO_MANY_ATTEMPTS";

/** What `bookings.giveEmail` answers. */
export type GiveEmailResult =
  | { readonly outcome: "given" }
  | { readonly outcome: "rejected"; readonly problem: GiveEmailProblem };

/** Why `bookings.retryPayment` didn't start a new payment. */
export type RetryPaymentProblem = RetryProblem | "NOT_FOUND" | "NOT_NEEDED" | "TOO_MANY_ATTEMPTS";

/** What `bookings.retryPayment` answers. */
export type RetryPaymentResult =
  | { readonly outcome: "retrying" }
  | { readonly outcome: "rejected"; readonly problem: RetryPaymentProblem };
