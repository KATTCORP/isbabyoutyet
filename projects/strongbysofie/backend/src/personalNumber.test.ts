import { expect, test } from "vitest";
import {
  hasLuhnCheckDigit,
  normalizeOrganisationNumber,
  normalizePersonalNumber,
} from "./personalNumber";

const TODAY = "2026-12-16";

function normalize(input: string) {
  return normalizePersonalNumber({ input, today: TODAY });
}

test("every accepted way of writing a personnummer becomes the same twelve digits", () => {
  // 18900101-9802 is from Skatteverket's published test numbers.
  expect(normalize("18900101-9802")).toBe("189001019802");
  expect(normalize("189001019802")).toBe("189001019802");
  expect(normalize("  189001019802 ")).toBe("189001019802");
  // 850709-9805 and 8507099805: a made-up number whose check digit holds.
  expect(normalize("850709-9805")).toBe("198507099805");
  expect(normalize("8507099805")).toBe("198507099805");
  expect(normalize("19850709-9805")).toBe("198507099805");
});

test("a short number is the latest birthday that has happened", () => {
  // 20 + 12 + 01: born 1 December 2020, not 1920.
  expect(normalize("201201-0001")).toBe("202012010001");
  // The 31st of December 2026 hasn't happened on the 16th, so this is 1926.
  expect(normalize("2612310009")).toBe("192612310009");
  expect(normalizePersonalNumber({ input: "2612310009", today: "2026-12-31" })).toBe(
    "202612310009",
  );
});

test("a space or a plus may stand where the dash does", () => {
  expect(normalize("18900101 9802")).toBe("189001019802");
  expect(normalize("850709 9805")).toBe("198507099805");
  // A full year says the century itself, whatever the separator.
  expect(normalize("19850709+9805")).toBe("198507099805");
});

test("a short number written with a plus is a century earlier: they have turned 100", () => {
  // 900101-9802 would be 1990; with the plus it is 1890.
  expect(normalize("900101-9802")).toBe("199001019802");
  expect(normalize("900101+9802")).toBe("189001019802");
  // 201201 is 2020 with a dash, 1920 with a plus.
  expect(normalize("201201+0001")).toBe("192012010001");
});

test("a wrong check digit, an impossible date and a birthday in the future are refused", () => {
  expect(normalize("18900101-9803")).toBeNull();
  expect(normalize("19850230-9803")).toBeNull();
  expect(normalize("19851301-9805")).toBeNull();
  expect(normalize("20270101-0007")).toBeNull();
  expect(normalize("")).toBeNull();
  expect(normalize("1890-01-01-9802")).toBeNull();
  expect(normalize("18900101  9802")).toBeNull();
  expect(normalize("18900101_9802")).toBeNull();
  expect(normalize("abcdefghij")).toBeNull();
  expect(normalizePersonalNumber({ input: "189001019802", today: "not a date" })).toBeNull();
});

test("a coordination number, with 60 added to the day, is accepted", () => {
  // Born 9 July 1985, written with day 69.
  expect(normalize("19850769-9802")).toBe("198507699802");
  expect(normalize("19850792-9803")).toBeNull();
});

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
