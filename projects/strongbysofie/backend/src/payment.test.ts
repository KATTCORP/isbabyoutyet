import { describe, expect, it } from "vitest";
import { formatSwishNumber, normalizeSwishNumber, payeeAlias } from "./payment";

describe("normalizeSwishNumber", () => {
  it.each([
    ["123 456 78 90", "1234567890"],
    ["1234567890", "1234567890"],
    [" 123-456 78 90 ", "1234567890"],
  ])("reads %j as %j", (input, written) => {
    expect(normalizeSwishNumber(input)).toBe(written);
  });

  it.each(["", "070-123 45 67", "123 456 78 9", "1244567890", "123 456 78 900"])(
    "refuses %j: payments go to a Swish Handel number",
    (input) => {
      expect(normalizeSwishNumber(input)).toBeNull();
    },
  );
});

it("writes a Swish number as people do", () => {
  expect(formatSwishNumber("1234679304")).toBe("123 467 93 04");
});

it("pays only a saved Swish number, never legacy invoice details", () => {
  expect(payeeAlias({ kind: "swish", swishNumber: "1234679304" })).toBe("1234679304");
  expect(
    payeeAlias({
      bankgiro: "5050-1055",
      kind: "legacyInvoice",
      swish: "1234679304",
      termsDays: 10,
    }),
  ).toBeNull();
  expect(payeeAlias(null)).toBeNull();
});
