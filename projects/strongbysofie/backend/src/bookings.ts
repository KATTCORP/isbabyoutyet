/**
 * The booking contract shared by the Convex functions (`convex/bookings.ts`)
 * and the web app's booking and admin pages. See the backend README's
 * Bookings section for the whole flow.
 */
import type { ConfirmationPhase } from "./emailDeliveries";
import type { CancelledClass, CourseKind, CourseSession, CourseVenue, Localized } from "./courses";
import type { PaymentInstructions } from "./payment";

/**
 * Where a booking is, as the admin pages show it (payment first). Nothing
 * is paid online: Sofie invoices each participant and marks the booking
 * paid when the money has arrived. The booking machine's states
 * (`convex/bookingMachine.ts`) read as these: `reserved`, `announced` and
 * `confirmed` are all `booked`.
 *
 * - `booked`: the place is held, the invoice is to come or unpaid.
 * - `paid`: Sofie marked it paid (`bookings.markPaid`); it has a receipt and
 *   keeps its place. Final.
 * - `cancelled`: Sofie cancelled it (`bookings.cancel`); its places are free again. Final.
 */
export type BookingStatus = "booked" | "paid" | "cancelled";

/** How the money reached Sofie, as she picks it when marking a booking paid. */
export type PaymentMethod = "bankgiro" | "swish" | "other";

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
  readonly email: string;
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

/** A stored participant's name parts, which rows made before the form split the name lack. */
export type StoredParticipantNameParts = {
  readonly firstName?: string;
  readonly lastName?: string;
};

/** A stored participant's first and last name, or `null` for each an old row lacks. */
export function participantNamePartsFromStored(
  stored: StoredParticipantNameParts,
): ParticipantNameParts {
  return { firstName: stored.firstName ?? null, lastName: stored.lastName ?? null };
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
 * `BookingDetails` as a stored row may hold them: rows made before the form
 * followed Sofie's own have `note` (what is now `health`), `experience` and
 * `joinGroupChat`, and no `health`. See the backend README's Schema changes.
 */
export type StoredBookingDetails = {
  readonly babyAge: string | null;
  readonly experience?: string;
  readonly health?: string;
  readonly instagramHandle: string | null;
  readonly joinGroupChat?: boolean;
  readonly note?: string;
};

/** A stored row's details as the API answers them: an old row's note is its health. */
export function bookingDetailsFromStored(stored: StoredBookingDetails): BookingDetails {
  return {
    babyAge: stored.babyAge,
    health: stored.health ?? stored.note ?? "",
    instagramHandle: stored.instagramHandle,
  };
}

/**
 * What `bookings.start` answers, once: everything the confirmation view
 * shows. Nothing public can read a booking afterwards, so the browser keeps
 * this until the page is left; the confirmation email says the same.
 * Never the personnummer or the address.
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
  readonly participant: { readonly email: string; readonly name: string };
  /** Six characters, e.g. `K7QXMP`: what to quote to Sofie. */
  readonly reference: string;
  /** The session days booked, in the order chosen. */
  readonly sessions: Array<CourseSession>;
  /** How many session days were booked; the amount is the course's price for it. */
  readonly sessionsPerWeek: number;
  readonly status: "booked";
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
 * A booking as its own page shows it (`bookings.byToken`): what was booked
 * and where it stands. Name and email, but never the personnummer or the
 * address.
 */
export type BookingView = Omit<BookingConfirmation, "accessToken" | "status"> & {
  /**
   * The classes of its days that Sofie cancelled, earliest first, each with
   * her reason. When every class it booked is cancelled, `payment` is `null`:
   * there is nothing left to pay for, and she sorts out any payment herself.
   */
  readonly cancelledClasses: Array<CancelledClass>;
  /**
   * Whether the page offers to fix the address: unpaid, and its latest
   * confirmation refused or not arrived for its address (`undelivered`;
   * `bookings.changeConfirmationEmail` allows the same).
   */
  readonly canChangeEmail: boolean;
  /**
   * Where the confirmation email stands (`ConfirmationPhase`), which the
   * page follows live while the booking is `reserved`: `sending`, `accepted`
   * and `retrying` show the progress; `undelivered` offers to fix the address
   * (`bookings.changeConfirmationEmail`).
   */
  readonly confirmation: ConfirmationPhase;
  /** Every class it booked is cancelled (a single class, say): nothing to come to, and `payment` is `null`. */
  readonly nothingLeft: boolean;
  /** `YYYY-MM-DD`, the day the money arrived; `null` unless `paid`. */
  readonly paidOn: string | null;
  /**
   * How to pay, while `booked` and only when Sofie has saved a bankgiro or
   * Swish number; `null` otherwise (then the invoice comes by email), and
   * when every class it booked is cancelled.
   */
  readonly payment: PaymentInstructions | null;
  /** For example `SBS-2027-0001`; `null` unless `paid`. */
  readonly receiptNumber: string | null;
  /** Where the booking is, as its page says it (`BookingPageStatus`). */
  readonly status: BookingPageStatus;
};

/**
 * Where a booking is, as its own page says it: the booking machine's state
 * (`convex/bookingMachine.ts`), with `announced` (the admins have heard of
 * it) read as `reserved`.
 *
 * - `reserved`: "Din plats är reserverad": its places are held, and its
 *   confirmation hasn't arrived yet.
 * - `confirmed`: "Du är bokad!": the confirmation arrived.
 * - `paid` and `cancelled`, as `BookingStatus`.
 */
export type BookingPageStatus = "cancelled" | "confirmed" | "paid" | "reserved";

/** Why `bookings.changeConfirmationEmail` didn't change the address. */
export type ConfirmationEmailProblem =
  | "EMAIL_INVALID"
  | "NOT_FOUND"
  | "NOT_NEEDED"
  | "TOO_MANY_ATTEMPTS";

/** What `bookings.changeConfirmationEmail` answers. */
export type ConfirmationEmailChange =
  | { readonly outcome: "changed" }
  | { readonly outcome: "rejected"; readonly problem: ConfirmationEmailProblem };
