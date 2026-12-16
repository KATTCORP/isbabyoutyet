import { expect, test } from "vitest";
import { normalizePhone } from "./phone";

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
});

test("Swedish landlines are fine too", () => {
  expect(normalizePhone("040-12 34 56")).toBe("+4640123456");
  expect(normalizePhone("08-123 456 78")).toBe("+46812345678");
  expect(normalizePhone("0410-123 45")).toBe("+4641012345");
});

test("a number from another country needs its country code", () => {
  expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
  expect(normalizePhone("0044 7700 900123")).toBe("+447700900123");
  expect(normalizePhone("+1 (212) 555-0123")).toBe("+12125550123");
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
});
