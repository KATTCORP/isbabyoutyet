import { expect, test } from "vitest";
import { hasLuhnCheckDigit, normalizeOrganisationNumber } from "./personalNumber";

test("the Luhn check reads digits only", () => {
  expect(hasLuhnCheckDigit("9001019802")).toBe(true);
  expect(hasLuhnCheckDigit("9001019803")).toBe(false);
  expect(hasLuhnCheckDigit("90010198o2")).toBe(false);
});

test("an organisation number is stored as NNNNNN-NNNN", () => {
  // 121212-1212 is the well-known made-up number; its check digit holds.
  expect(normalizeOrganisationNumber("1212121212")).toBe("121212-1212");
  expect(normalizeOrganisationNumber(" 121212-1212 ")).toBe("121212-1212");
  // A sole trader types her personnummer, with or without the century.
  expect(normalizeOrganisationNumber("18900101-9802")).toBe("900101-9802");
  expect(normalizeOrganisationNumber("121212-1213")).toBeNull();
  expect(normalizeOrganisationNumber("12121-21212")).toBeNull();
  expect(normalizeOrganisationNumber("")).toBeNull();
});
