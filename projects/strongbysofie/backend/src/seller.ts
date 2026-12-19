/**
 * Who sells the courses and whether she charges VAT: what every receipt
 * (`receipts.ts`) prints about the seller. Sofie enters it at `/admin`
 * (`settings.saveSeller`) and it lives in the `settings` table, not in this
 * public repo: a sole trader's organisation number is her personnummer.
 */
import { isPaymentTerms, normalizeBankgiro, normalizeSwish } from "./payment";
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

/**
 * The VAT registration number (momsregistreringsnummer) Skatteverket gives
 * a registered seller: `SE`, the ten digits of her organisation number (a
 * sole trader's personnummer) and `01`, e.g. `SE556677889901` for
 * `556677-8899`.
 */
export function vatNumber(organisationNumber: string) {
  return `SE${organisationNumber.replaceAll(/\D/g, "").slice(-10)}01`;
}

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
  /** Where participants pay and how soon; not printed on receipts. */
  readonly payment: SellerPayment;
};

/** The `settings` row's seller: the organisation number only as sealed text. */
export type StoredSeller = SellerDetails & { readonly organisationNumberEncrypted: string };

/** Why seller details can't be saved. The settings form shows each as a message. */
export const SELLER_PROBLEMS = [
  "ADDRESS_MISSING",
  "BANKGIRO_INVALID",
  "NAME_MISSING",
  "ORGANISATION_NUMBER_INVALID",
  "PAYMENT_TERMS_INVALID",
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

/** An optional number: empty is `null`, anything else must read as one. */
type OptionalNumber = { readonly ok: false } | { readonly ok: true; readonly value: string | null };

function optionalNumber(
  input: string | null,
  normalize: (input: string) => string | null,
): OptionalNumber {
  const trimmed = input?.trim() ?? "";
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  const value = normalize(trimmed);
  return value === null ? { ok: false } : { ok: true, value };
}

/**
 * Checks seller details and tidies them: trimmed texts, empty address lines
 * dropped, the organisation number as `NNNNNN-NNNN`, the bankgiro number as
 * `NNN-NNNN` / `NNNN-NNNN` and the Swish number as it is written. A name,
 * one to four address lines, an organisation number whose check digit holds
 * and, when registered for VAT, a rate above 0 and below 100 are required.
 * Bankgiro and Swish are optional (empty is `null`) but must be real
 * numbers when given; the payment term is 1 to 60 whole days.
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
  const bankgiro = optionalNumber(input.payment.bankgiro, normalizeBankgiro);
  if (!bankgiro.ok) {
    problems.push("BANKGIRO_INVALID");
  }
  const swish = optionalNumber(input.payment.swish, normalizeSwish);
  if (!swish.ok) {
    problems.push("SWISH_INVALID");
  }
  if (!isPaymentTerms(input.payment.termsDays)) {
    problems.push("PAYMENT_TERMS_INVALID");
  }
  if (problems.length > 0 || organisationNumber === null || !bankgiro.ok || !swish.ok) {
    return { ok: false, problems };
  }
  return {
    ok: true,
    seller: {
      addressLines,
      approvedForFSkatt: input.approvedForFSkatt,
      name,
      organisationNumber,
      payment: { bankgiro: bankgiro.value, swish: swish.value, termsDays: input.payment.termsDays },
      vat: vat.registered ? { ratePercent: vat.ratePercent, registered: true } : vat,
    },
  };
}
