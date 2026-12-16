import { expect, test } from "vitest";
import { addDays, paymentInstructions } from "./payment";
import type { PaymentInstructionsInput } from "./payment";

test("the due date counts calendar days from the day of booking, across months and years", () => {
  expect(addDays("2027-01-12", 10)).toBe("2027-01-22");
  expect(addDays("2026-12-28", 10)).toBe("2027-01-07");
  expect(addDays("2028-02-25", 5)).toBe("2028-03-01");
});

test("instructions only when there is a bankgiro or a Swish number to pay to", () => {
  const booking: Omit<PaymentInstructionsInput, "payment"> = {
    amountSek: 960,
    bookedOn: "2027-01-12",
    reference: "SBS7KQ2MXHP",
  };
  expect(paymentInstructions({ ...booking, payment: null })).toBeNull();
  expect(
    paymentInstructions({ ...booking, payment: { bankgiro: null, swish: null, termsDays: 10 } }),
  ).toBeNull();
  expect(
    paymentInstructions({
      ...booking,
      payment: { bankgiro: "5050-1055", swish: null, termsDays: 14 },
    }),
  ).toEqual({
    amountSek: 960,
    bankgiro: "5050-1055",
    dueDate: "2027-01-26",
    reference: "SBS7KQ2MXHP",
    swish: null,
  });
});
