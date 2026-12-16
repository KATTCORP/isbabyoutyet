import { expect, test } from "vitest";

import { localeChoiceFromCookie } from "@/lib/locale-choice";

test("only an explicit language cookie is a choice", () => {
  expect(localeChoiceFromCookie("a=1; PARAGLIDE_LOCALE=sv")).toBe("sv");
  expect(localeChoiceFromCookie("PARAGLIDE_LOCALE=en-GB")).toBe("en-GB");
  expect(localeChoiceFromCookie("PARAGLIDE_LOCALE=fr")).toBeNull();
  expect(localeChoiceFromCookie("a=1")).toBeNull();
  expect(localeChoiceFromCookie(null)).toBeNull();
});
