import { expect, test } from "vitest";
import { formatPhone, normalizePhone } from "./phone";

test("every common way of writing a Swedish mobile number is stored the same", () => {
  for (const typed of [
    "0701234567",
    "070-123 45 67",
    "070 123 45 67",
    "+46 70 123 45 67",
    "+46701234567",
    "+46 (0)70-123 45 67",
    "0046 70 123 45 67",
    " 070.123.45.67 ",
  ]) {
    expect(normalizePhone(typed)).toBe("+46701234567");
  }
  expect(formatPhone("+46701234567")).toBe("070-123 45 67");
});

test("Swedish landlines are fine too, shown with their area code", () => {
  expect(normalizePhone("040-12 34 56")).toBe("+4640123456");
  expect(formatPhone("+4640123456")).toBe("040-12 34 56");
  expect(normalizePhone("08-123 456 78")).toBe("+46812345678");
  expect(formatPhone("+46812345678")).toBe("08-12 34 56 78");
  expect(normalizePhone("0410-123 45")).toBe("+4641012345");
  expect(formatPhone("+4641012345")).toBe("0410-123 45");
  expect(formatPhone("+46401234567")).toBe("040-123 45 67");
});

test("a number from another country needs its country code, and keeps it", () => {
  expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
  expect(normalizePhone("0044 7700 900123")).toBe("+447700900123");
  expect(formatPhone("+447700900123")).toBe("+44 7700900123");
  expect(normalizePhone("+1 (212) 555-0123")).toBe("+12125550123");
  expect(formatPhone("+12125550123")).toBe("+1 2125550123");
  expect(formatPhone("+358401234567")).toBe("+358 401234567");
});

test("too few digits, too many, letters and a foreign number without a country code are refused", () => {
  for (const typed of [
    "",
    "070-123 45",
    "070-123 45 678",
    "071-123 45 67",
    "012345",
    "7700 900123",
    "+44 12345",
    "+4412345678901234567",
    "+0701234567",
    "070-12E 45 67",
    "ring mig",
    "+46 70 123 45",
  ]) {
    expect(normalizePhone(typed)).toBeNull();
  }
  // What isn't a stored number is shown as it is.
  expect(formatPhone("46701234567")).toBe("46701234567");
});
