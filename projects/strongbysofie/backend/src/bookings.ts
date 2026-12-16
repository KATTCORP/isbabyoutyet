/**
 * The booking contract shared by the Convex functions (`convex/bookings.ts`)
 * and the web app's booking and admin pages. See the backend README's
 * Bookings section for the whole flow.
 */
import type { CourseKind, CourseSession, CourseVenue, Localized } from "./courses";
import type { PaymentInstructions } from "./payment";

/**
 * Where a booking is. Nothing is paid online: Sofie invoices each
 * participant and marks the booking paid when the money has arrived.
 *
 * - `booked`: the place is held, the invoice is to come or unpaid.
 * - `paid`: Sofie marked it paid (`bookings.markPaid`); it has a receipt and
 *   keeps its place. Final.
 * - `cancelled`: Sofie cancelled it (`bookings.cancel`); its places are free again. Final.
 */
export type BookingStatus = "booked" | "paid" | "cancelled";

/** How the money reached Sofie, as she picks it when marking a booking paid. */
export type PaymentMethod = "bankgiro" | "swish" | "other";

/** How much muay thai the participant has done. */
export type Experience = "new" | "some" | "experienced";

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
  readonly name: string;
  /**
   * A Swedish personnummer as typed (`YYYYMMDD-NNNN`, `YYYYMMDDNNNN`,
   * `YYMMDD-NNNN`, `YYMMDDNNNN`), for the invoice. Stored encrypted, as
   * twelve digits, and only admins read it back.
   */
  readonly personalNumber: string;
  /**
   * As typed in the form (`070-123 45 67`, `+46 70 123 45 67`, `+44 7700
   * 900123`, …); stored as E.164, `+46701234567` (`phone.ts`).
   */
  readonly phone: string;
};

export type BookingDetails = {
  /** Mammaträning only; dropped for other kinds. */
  readonly babyAge: string | null;
  readonly experience: Experience;
  /** Without the `@`. */
  readonly instagramHandle: string | null;
  /** Whether Sofie should add them to the course's Instagram group chat. */
  readonly joinGroupChat: boolean;
  /** Anything Sofie should know (injuries, questions); may be empty. */
  readonly note: string;
};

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
  /** As stored: the name with single spaces, the email lowercased. */
  readonly participant: { readonly email: string; readonly name: string };
  /** `SBS` + 8 characters, e.g. `SBS7KQ2MXHP`: what to quote to Sofie. */
  readonly reference: string;
  /** The session days booked, in the order chosen. */
  readonly sessions: Array<CourseSession>;
  /** How many session days were booked; the amount is the course's price for it. */
  readonly sessionsPerWeek: number;
  readonly status: "booked";
};

/** Unambiguous characters for booking references (no 0/O, 1/I). */
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const BOOKING_REFERENCE_PREFIX = "SBS";

/**
 * A booking reference (`SBS` + 8 characters, e.g. `SBS7KQ2MXHP`) from 8
 * random bytes. The alphabet has 32 characters, so the low five bits of each
 * byte pick one without bias.
 */
export function bookingReferenceFromBytes(bytes: Uint8Array) {
  if (bytes.length !== 8) {
    throw new Error("A booking reference needs exactly 8 random bytes");
  }
  const characters = [...bytes].map((byte) => REFERENCE_ALPHABET.charAt(byte % 32));
  return `${BOOKING_REFERENCE_PREFIX}${characters.join("")}`;
}

/**
 * A booking as its own page shows it (`bookings.byToken`): what was booked
 * and where it stands. Name and email, but never the personnummer, the
 * address or the phone number.
 */
export type BookingView = Omit<BookingConfirmation, "accessToken" | "status"> & {
  /** `YYYY-MM-DD`, the day the money arrived; `null` unless `paid`. */
  readonly paidOn: string | null;
  /**
   * How to pay, while `booked` and only when Sofie has saved a bankgiro or
   * Swish number; `null` otherwise (then the invoice comes by email).
   */
  readonly payment: PaymentInstructions | null;
  /** For example `SBS-2027-0001`; `null` unless `paid`. */
  readonly receiptNumber: string | null;
  readonly status: BookingStatus;
};
