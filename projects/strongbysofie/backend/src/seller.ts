/**
 * Who sells the courses and whether she charges VAT: what every receipt
 * (`receipts.ts`) prints about the seller. Sofie enters it at `/admin`
 * (`settings.saveSeller`) and it lives in the `settings` table, not in this
 * public repo: a sole trader's organisation number is her personnummer.
 */
import { normalizeSwishNumber } from "./payment";
import type { SellerPayment } from "./payment";
import { normalizeOrganisationNumber } from "./personalNumber";

/** VAT (moms) is part of the course price when she is registered for it. */
export type SellerVat =
  | { readonly registered: false }
  | {
      /** In percent, e.g. `6` for sports and exercise; ask her accountant. */
      readonly ratePercent: number;
      readonly registered: true;
    };

/** The seller's details apart from the organisation number. */
export type SellerDetails = {
  /** Street and postal lines, as they print under the name. */
  readonly addressLines: Array<string>;
  /** Prints "Godkänd för F-skatt" on the receipt. */
  readonly approvedForFSkatt: boolean;
  /** The legal name: hers for a sole trader (enskild firma), or the company's. */
  readonly name: string;
  readonly vat: SellerVat;
};

/** What `settings.getSeller` answers and `settings.saveSeller` takes. */
export type Seller = SellerDetails & {
  /** `NNNNNN-NNNN`; a sole trader's is her personnummer. */
  readonly organisationNumber: string;
  /** The Swish number participants pay; not printed on receipts. */
  readonly payment: SellerPayment;
};

/** The `settings` row's seller: the organisation number only as sealed text. */
export type StoredSeller = SellerDetails & { readonly organisationNumberEncrypted: string };

/** Why seller details can't be saved. The settings form shows each as a message. */
export const SELLER_PROBLEMS = [
  "ADDRESS_MISSING",
  "NAME_MISSING",
  "ORGANISATION_NUMBER_INVALID",
  "SWISH_INVALID",
  "VAT_RATE_INVALID",
] as const;

export type SellerProblem = (typeof SELLER_PROBLEMS)[number];

/** What a rejected `settings.saveSeller` throws, as `ConvexError` data. */
export type SellerRejection = {
  code: "SELLER_REJECTED";
  problems: Array<SellerProblem>;
};

export type SellerCheck =
  | { readonly ok: false; readonly problems: ReadonlyArray<SellerProblem> }
  | { readonly ok: true; readonly seller: Seller };

const MAX_ADDRESS_LINES = 4;
const LINE_MAX_LENGTH = 100;

/**
 * Checks seller details and tidies them: trimmed texts, empty address lines
 * dropped, the organisation number as `NNNNNN-NNNN` and the Swish number as
 * ten digits. A name, one to four address lines, an organisation number
 * whose check digit holds, a Swish Handel number (`123…`, which every
 * booking's payment goes to) and, when registered for VAT, a rate above 0
 * and below 100 are required.
 */
export function checkSeller(input: Seller): SellerCheck {
  const problems: Array<SellerProblem> = [];
  const name = input.name.trim();
  if (name.length === 0 || name.length > LINE_MAX_LENGTH) {
    problems.push("NAME_MISSING");
  }
  const addressLines = input.addressLines
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const linesFit = addressLines.every((line) => line.length <= LINE_MAX_LENGTH);
  if (addressLines.length === 0 || addressLines.length > MAX_ADDRESS_LINES || !linesFit) {
    problems.push("ADDRESS_MISSING");
  }
  const organisationNumber = normalizeOrganisationNumber(input.organisationNumber);
  if (organisationNumber === null) {
    problems.push("ORGANISATION_NUMBER_INVALID");
  }
  const vat = input.vat;
  if (vat.registered && !(vat.ratePercent > 0 && vat.ratePercent < 100)) {
    problems.push("VAT_RATE_INVALID");
  }
  const swishNumber = normalizeSwishNumber(input.payment.swishNumber);
  if (swishNumber === null) {
    problems.push("SWISH_INVALID");
  }
  if (problems.length > 0 || organisationNumber === null || swishNumber === null) {
    return { ok: false, problems };
  }
  return {
    ok: true,
    seller: {
      addressLines,
      approvedForFSkatt: input.approvedForFSkatt,
      name,
      organisationNumber,
      payment: { swishNumber },
      vat: vat.registered ? { ratePercent: vat.ratePercent, registered: true } : vat,
    },
  };
}
