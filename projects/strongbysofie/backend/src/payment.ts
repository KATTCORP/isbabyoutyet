/**
 * How a participant pays Sofie: the bankgiro and Swish numbers she saves
 * with her seller details (`settings.saveSeller`), and how many days a
 * booking has to pay in. When at least one of the numbers is set, the
 * confirmation email and the booking's own page say exactly what to pay,
 * where, marked with what and by when; when neither is, they say Sofie
 * emails how to pay.
 *
 * Pure: shared by `settings.ts`, `bookings.byToken`, the emails and the
 * admin settings form.
 */
import { hasLuhnCheckDigit } from "./personalNumber";
import { normalizePhone } from "./phone";

/** Days to pay in when nothing else is saved. */
export const DEFAULT_PAYMENT_TERMS_DAYS = 10;

/** The longest payment term the settings accept, in days. */
export const MAX_PAYMENT_TERMS_DAYS = 60;

/** Where and how soon to pay, as saved with the seller details. */
export type SellerPayment = {
  /** `NNN-NNNN` or `NNNN-NNNN`; `null` when she doesn't take bankgiro. */
  readonly bankgiro: string | null;
  /** `123 456 78 90` (a Swish number) or `070-123 45 67` (a mobile); `null` when she doesn't take Swish. */
  readonly swish: string | null;
  /** Whole days from the day of booking, 1 to {@link MAX_PAYMENT_TERMS_DAYS}. */
  readonly termsDays: number;
};

/** What a settings row without payment details means: nothing to pay to yet, ten days. */
export const NO_PAYMENT_DETAILS: SellerPayment = {
  bankgiro: null,
  swish: null,
  termsDays: DEFAULT_PAYMENT_TERMS_DAYS,
};

/**
 * A bankgiro number as `NNN-NNNN` or `NNNN-NNNN`, or `null` when it isn't
 * one. Spaces are ignored and the dash may be left out; the last digit must
 * be its check digit (modulus 10, like every bankgiro number).
 */
export function normalizeBankgiro(input: string): string | null {
  const match = /^(\d{3,4})-?(\d{4})$/.exec(input.replaceAll(/\s/g, ""));
  if (!match) {
    return null;
  }
  const [, head = "", tail = ""] = match;
  return hasLuhnCheckDigit(`${head}${tail}`) ? `${head}-${tail}` : null;
}

/**
 * A number to Swish to, or `null` when it isn't one: a business's Swish
 * number (`123` and seven more digits, written `123 456 78 90`), or a
 * Swedish mobile number for Swish privat (written `070-123 45 67`).
 */
export function normalizeSwish(input: string): string | null {
  const compact = input.replaceAll(/[\s\-().]/g, "");
  const swishNumber = /^123(\d{3})(\d{2})(\d{2})$/.exec(compact);
  if (swishNumber) {
    const [, a = "", b = "", c = ""] = swishNumber;
    return `123 ${a} ${b} ${c}`;
  }
  const phone = normalizePhone(input);
  const mobile = phone === null ? null : /^\+46(7\d)(\d{3})(\d{2})(\d{2})$/.exec(phone);
  if (!mobile) {
    return null;
  }
  const [, area = "", a = "", b = "", c = ""] = mobile;
  return `0${area}-${a} ${b} ${c}`;
}

/** Whether `days` is a payment term the settings accept. */
export function isPaymentTerms(days: number) {
  return Number.isInteger(days) && days >= 1 && days <= MAX_PAYMENT_TERMS_DAYS;
}

/**
 * What to pay, where, marked with what and by when. Only for a booking that
 * is waiting to be paid, and only when the seller has a bankgiro or a Swish
 * number to pay to.
 */
export type PaymentInstructions = {
  readonly amountSek: number;
  readonly bankgiro: string | null;
  /** `YYYY-MM-DD`: the day of booking plus the payment term. */
  readonly dueDate: string;
  /** What to mark the payment with: the booking reference. */
  readonly reference: string;
  readonly swish: string | null;
};

/** A booking waiting to be paid, and the seller's payment details if any are saved. */
export type PaymentInstructionsInput = {
  readonly amountSek: number;
  /** `YYYY-MM-DD`, the day of booking in Stockholm. */
  readonly bookedOn: string;
  readonly payment: SellerPayment | null;
  readonly reference: string;
};

/** `YYYY-MM-DD` plus `days` calendar days. */
export function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * How to pay for a booking, or `null` when there is nowhere to pay yet (no
 * bankgiro and no Swish number saved): then Sofie emails how to pay.
 */
export function paymentInstructions(input: PaymentInstructionsInput): PaymentInstructions | null {
  const payment = input.payment;
  if (payment === null || (payment.bankgiro === null && payment.swish === null)) {
    return null;
  }
  return {
    amountSek: input.amountSek,
    bankgiro: payment.bankgiro,
    dueDate: addDays(input.bookedOn, payment.termsDays),
    reference: input.reference,
    swish: payment.swish,
  };
}

/**
 * Opens Swish with the number, the amount and the message filled in and
 * locked (`edit` left out), as a link or as a QR code. Swish's format:
 * https://atdeveloper.swish.nu/documentation/guides/generate-qr-codes
 */
export function swishLink(
  payment: Pick<PaymentInstructions, "amountSek" | "reference"> & { readonly swish: string },
) {
  // Digits only, a mobile with its country code: `070-123 45 67` is `46701234567`.
  const number = payment.swish.replaceAll(/\D/g, "").replace(/^0/, "46");
  return `https://app.swish.nu/1/p/sw/?sw=${number}&amt=${payment.amountSek.toFixed(2)}&msg=${encodeURIComponent(payment.reference)}`;
}
