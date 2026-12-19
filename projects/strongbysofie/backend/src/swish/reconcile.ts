/**
 * What Swish's answer about a booking's payment request means for it. Pure,
 * so every case is unit-tested; `swish.applyStatus` hands the answer to the
 * booking machine as the matching `SWISH_REPORTED_*` event.
 *
 * Swish's callback body is never trusted: it only names a request id, and
 * the answer reconciled here is always one read back from Swish over mutual
 * TLS (`swish.checkPayment`). An answer that doesn't match what was sent
 * (another id, payee, currency, amount or reference) is an error, never a
 * payment.
 */
import type { RemotePaymentRequest } from "./paymentRequest";

/** What was sent: what Swish's answer must match. */
export type ReconcileExpectation = {
  readonly amountSek: number;
  readonly instructionId: string;
  readonly payeeAlias: string;
  /** The booking reference, sent as `payeePaymentReference`. */
  readonly reference: string;
};

/** Swish's code for "the payer didn't answer in time": the request expired. */
export const SWISH_TIMEOUT_ERROR_CODE = "TM01";

/** The codes an answer that doesn't match what was sent is recorded as. */
export const MISMATCH_ERROR_CODES = {
  amount: "MISMATCH_AMOUNT",
  currency: "MISMATCH_CURRENCY",
  id: "MISMATCH_ID",
  payee: "MISMATCH_PAYEE",
  reference: "MISMATCH_REFERENCE",
} as const satisfies Record<"amount" | "currency" | "id" | "payee" | "reference", string>;

/**
 * What the answer means:
 *
 * - `pending`: Swish is still waiting for the payer (`CREATED`).
 * - `paid`: the money moved (`PAID`, and everything matches).
 * - `declined`: the payer said no in the app (`DECLINED`).
 * - `expired`: nobody paid in time (`ERROR` with `TM01`).
 * - `error`: anything else that ended it (`ERROR`, `CANCELLED`), or an
 *   answer that doesn't match what was sent (`MISMATCH_*`), with its code.
 */
export type ReconcileDecision =
  | { readonly kind: "pending" }
  | {
      readonly datePaid: string | null;
      readonly kind: "paid";
      readonly paymentReference: string;
    }
  | { readonly kind: "declined" }
  | { readonly kind: "expired" }
  | { readonly code: string; readonly kind: "error" };

function mismatch(expected: ReconcileExpectation, remote: RemotePaymentRequest) {
  if (remote.id.toUpperCase() !== expected.instructionId) {
    return MISMATCH_ERROR_CODES.id;
  }
  if (remote.payeeAlias !== expected.payeeAlias) {
    return MISMATCH_ERROR_CODES.payee;
  }
  if (remote.currency !== "SEK") {
    return MISMATCH_ERROR_CODES.currency;
  }
  if (Math.abs(remote.amount - expected.amountSek) > 0.001) {
    return MISMATCH_ERROR_CODES.amount;
  }
  if (
    remote.payeePaymentReference !== null &&
    remote.payeePaymentReference !== expected.reference
  ) {
    return MISMATCH_ERROR_CODES.reference;
  }
  return null;
}

/** What Swish's answer means for the request that was sent (see {@link ReconcileDecision}). */
export function reconcileDecision(
  expected: ReconcileExpectation,
  remote: RemotePaymentRequest,
): ReconcileDecision {
  const mismatchCode = mismatch(expected, remote);
  if (mismatchCode !== null) {
    return { code: mismatchCode, kind: "error" };
  }
  switch (remote.status) {
    case "CREATED": {
      return { kind: "pending" };
    }
    case "PAID": {
      // A paid request always has Swish's own reference; one without is no proof of payment.
      return remote.paymentReference === null
        ? { code: "PAID_WITHOUT_REFERENCE", kind: "error" }
        : { datePaid: remote.datePaid, kind: "paid", paymentReference: remote.paymentReference };
    }
    case "DECLINED": {
      return { kind: "declined" };
    }
    case "CANCELLED": {
      return { code: remote.errorCode ?? "CANCELLED", kind: "error" };
    }
    case "ERROR": {
      return remote.errorCode === SWISH_TIMEOUT_ERROR_CODE
        ? { kind: "expired" }
        : { code: remote.errorCode ?? "ERROR", kind: "error" };
    }
    default: {
      const _exhaustive: never = remote.status;
      return _exhaustive;
    }
  }
}
