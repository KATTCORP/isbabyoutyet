/**
 * Where participants pay: the Swish number Sofie saves with her seller
 * details (`settings.saveSeller`), which every booking's Swish payment
 * request goes to (its payee alias). Payments are made with Swish Handel,
 * so it is a business Swish number: `123` and seven more digits, tied to
 * the deployment's Swish certificate.
 *
 * Pure: shared by `settings.ts`, `bookings.ts`, the Swish actions and the
 * admin settings form.
 */

/** The Swish number participants pay, as the settings form sends it. */
export type SellerPayment = {
  /** As typed (`123 456 78 90`, `1234567890`); stored as ten digits. */
  readonly swishNumber: string;
};

/**
 * The payment details as the `settings` row holds them. `swish`: ten digits
 * (`1234567890`), the payee alias. `legacyInvoice`: saved before payments
 * went through Swish, when Sofie invoiced by hand (a bankgiro or Swish
 * number to pay to, and days to pay in); kept as it was, read by nothing,
 * and no booking can be made until she saves a Swish number.
 */
export type StoredSellerPayment =
  | { readonly kind: "swish"; readonly swishNumber: string }
  | {
      readonly bankgiro: string | null;
      readonly kind: "legacyInvoice";
      readonly swish: string | null;
      readonly termsDays: number;
    };

/**
 * A Swish Handel number as Swish takes it (its payee alias, ten digits:
 * `1234567890`), or `null` when the input isn't one. Spaces, dashes and
 * brackets are ignored.
 */
export function normalizeSwishNumber(input: string): string | null {
  const compact = input.replaceAll(/[\s\-().]/g, "");
  return /^123\d{7}$/.test(compact) ? compact : null;
}

/** A Swish number as people write it: `1234567890` → `123 456 78 90`. */
export function formatSwishNumber(swishNumber: string) {
  const match = /^(123)(\d{3})(\d{2})(\d{2})$/.exec(swishNumber);
  if (!match) {
    return swishNumber;
  }
  const [, a = "", b = "", c = "", d = ""] = match;
  return `${a} ${b} ${c} ${d}`;
}

/** The Swish number payment requests go to, or `null` while none is saved (no settings, or legacy ones). */
export function payeeAlias(payment: StoredSellerPayment | null) {
  return payment?.kind === "swish" ? payment.swishNumber : null;
}
