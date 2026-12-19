import { describe, expect, it } from "vitest";
import type { RemotePaymentRequest } from "./paymentRequest";
import { MISMATCH_ERROR_CODES, reconcileDecision } from "./reconcile";
import type { ReconcileExpectation } from "./reconcile";

const ID = "0123456789ABCDEF0123456789ABCDEF";

const EXPECTED: ReconcileExpectation = {
  amountSek: 960,
  instructionId: ID,
  payeeAlias: "1234679304",
  reference: "K7QXMP",
};

function remote(overrides: Partial<RemotePaymentRequest>): RemotePaymentRequest {
  return {
    amount: 960,
    currency: "SEK",
    datePaid: null,
    errorCode: null,
    errorMessage: null,
    id: ID,
    payeeAlias: "1234679304",
    payeePaymentReference: "K7QXMP",
    payerAlias: null,
    paymentReference: null,
    status: "CREATED",
    ...overrides,
  };
}

const PAID = remote({
  datePaid: "2026-12-14T22:00:04.000Z",
  payerAlias: "46701234567",
  paymentReference: "PAYREF",
  status: "PAID",
});

describe("reconcileDecision", () => {
  it("reads a matching PAID as paid, with Swish's reference", () => {
    expect(reconcileDecision(EXPECTED, PAID)).toEqual({
      datePaid: "2026-12-14T22:00:04.000Z",
      kind: "paid",
      paymentReference: "PAYREF",
    });
  });

  it("waits while Swish waits", () => {
    expect(reconcileDecision(EXPECTED, remote({}))).toEqual({ kind: "pending" });
  });

  it("reads the payer's no, a timeout and other errors apart", () => {
    expect(reconcileDecision(EXPECTED, remote({ status: "DECLINED" }))).toEqual({
      kind: "declined",
    });
    expect(reconcileDecision(EXPECTED, remote({ errorCode: "TM01", status: "ERROR" }))).toEqual({
      kind: "expired",
    });
    expect(reconcileDecision(EXPECTED, remote({ errorCode: "BANKIDCL", status: "ERROR" }))).toEqual(
      { code: "BANKIDCL", kind: "error" },
    );
    expect(reconcileDecision(EXPECTED, remote({ status: "CANCELLED" }))).toEqual({
      code: "CANCELLED",
      kind: "error",
    });
  });

  type Mismatch = {
    readonly code: string;
    readonly overrides: Partial<RemotePaymentRequest>;
    readonly what: string;
  };
  it.each<Mismatch>([
    { code: MISMATCH_ERROR_CODES.id, overrides: { id: "F".repeat(32) }, what: "id" },
    { code: MISMATCH_ERROR_CODES.payee, overrides: { payeeAlias: "1231111111" }, what: "payee" },
    { code: MISMATCH_ERROR_CODES.currency, overrides: { currency: "EUR" }, what: "currency" },
    { code: MISMATCH_ERROR_CODES.amount, overrides: { amount: 1 }, what: "amount" },
    {
      code: MISMATCH_ERROR_CODES.reference,
      overrides: { payeePaymentReference: "OTHER1" },
      what: "reference",
    },
  ])("never reads a PAID with another $what as paid", ({ code, overrides }) => {
    expect(reconcileDecision(EXPECTED, { ...PAID, ...overrides })).toEqual({ code, kind: "error" });
  });

  it("never reads a PAID without Swish's own reference as paid", () => {
    expect(reconcileDecision(EXPECTED, { ...PAID, paymentReference: null })).toEqual({
      code: "PAID_WITHOUT_REFERENCE",
      kind: "error",
    });
  });

  it("accepts the id in lowercase and an answer that leaves the reference out", () => {
    expect(
      reconcileDecision(EXPECTED, { ...PAID, id: ID.toLowerCase(), payeePaymentReference: null }),
    ).toMatchObject({ kind: "paid" });
  });
});
