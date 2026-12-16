// @vitest-environment jsdom
import { expect, test } from "vitest";

import {
  currencyLabel,
  formatCount,
  formatDay,
  formatLocalDate,
  formatMoney,
  formatPercent,
  formatRelative,
  formatTime,
  initials,
  localDayNumber,
  localized,
} from "@/lib/format";
import { makeResource } from "@marvetta/backend/convex/test.resource";
import { cookieName } from "@/paraglide/runtime";

/** Swedish UI until disposed (the Paraglide cookie, as the language menu sets it). */
function swedishResource() {
  document.cookie = `${cookieName}=sv; path=/`;
  return makeResource({}, () => {
    document.cookie = `${cookieName}=; path=/; max-age=0`;
  });
}

const STOCKHOLM = "Europe/Stockholm";
const AT = Date.UTC(2026, 11, 15, 17, 30);

test("money drops the decimals for whole amounts and keeps them otherwise", async () => {
  expect(formatMoney({ currency: "GBP", ore: 1800 })).toBe("£18");
  expect(formatMoney({ currency: "GBP", ore: 1850 })).toBe("£18.50");
  using _sv = swedishResource();
  // Paraglide caches the cookie it read until the next microtask.
  await Promise.resolve();
  expect(formatMoney({ currency: "SEK", ore: 20_000 }).replaceAll(/\s/g, " ")).toBe("200 kr");
});

test("numbers, shares, times and dates follow the UI language", async () => {
  expect(formatPercent(0.815)).toBe("82%");
  expect(formatCount(1240)).toBe("1,240");
  expect(formatTime({ at: AT, timeZone: STOCKHOLM })).toBe("18:30");
  expect(formatLocalDate({ date: "2026-12-15", style: "long" })).toBe("Tuesday 15 December");
  expect(formatLocalDate({ date: "2026-12-15", style: "medium" })).toBe("Tue 15 Dec");
  expect(formatLocalDate({ date: "2026-12-15", style: "short" })).toBe("15 Dec");
  expect(formatLocalDate({ date: "2026-12-15", style: "weekday" })).toBe("Tue");
  expect(localDayNumber("2026-12-05")).toBe("5");
  using _sv = swedishResource();
  // Paraglide caches the cookie it read until the next microtask.
  await Promise.resolve();
  expect(formatLocalDate({ date: "2026-12-15", style: "long" })).toBe("tisdag 15 december");
});

test("a day shows its year only when it isn't this year's", () => {
  expect(formatDay({ at: AT, now: AT, timeZone: STOCKHOLM })).toBe("15 Dec");
  expect(formatDay({ at: Date.UTC(2025, 5, 2), now: AT, timeZone: STOCKHOLM })).toBe("2 Jun 2025");
});

test("relative times pick the largest unit that fits", () => {
  const now = AT;
  expect(formatRelative({ at: now + 5 * 60_000, now })).toBe("in 5 minutes");
  expect(formatRelative({ at: now - 3 * 3_600_000, now })).toBe("3 hours ago");
  expect(formatRelative({ at: now - 86_400_000, now })).toBe("yesterday");
  expect(formatRelative({ at: now + 90 * 86_400_000, now })).toBe("in 3 months");
});

test("coach-written text falls back to the other language when a side is blank", async () => {
  expect(localized({ en: "Beginners", sv: "Nybörjare" })).toBe("Beginners");
  expect(localized({ en: "", sv: "Nybörjare" })).toBe("Nybörjare");
  using _sv = swedishResource();
  // Paraglide caches the cookie it read until the next microtask.
  await Promise.resolve();
  expect(localized({ en: "Beginners", sv: "Nybörjare" })).toBe("Nybörjare");
  expect(localized({ en: "Beginners", sv: "" })).toBe("Beginners");
});

test("initials take the first letters of the first two words", () => {
  expect(initials("Kraft Muay Thai")).toBe("KM");
  expect(initials("  åsa  ")).toBe("Å");
  expect(initials("")).toBe("");
});

test("a currency by name and code, in the UI's language", () => {
  expect(currencyLabel("NOK")).toBe("Norwegian Krone (NOK)");
  expect(currencyLabel("EUR")).toBe("Euro (EUR)");
});
