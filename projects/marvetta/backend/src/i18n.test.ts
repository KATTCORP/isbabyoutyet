import { expect, test } from "vitest";
import { isStudioLanguages, resolveSupportedLocale, studioLocale } from "./i18n";
import type { StudioLanguages } from "./i18n";

test("a studio writes in one language or both, its main one among them", () => {
  expect(isStudioLanguages({ defaultLocale: "sv", languages: ["sv"] })).toBe(true);
  expect(isStudioLanguages({ defaultLocale: "en-GB", languages: ["sv", "en-GB"] })).toBe(true);
  expect(isStudioLanguages({ defaultLocale: "sv", languages: [] })).toBe(false);
  expect(isStudioLanguages({ defaultLocale: "sv", languages: ["en-GB"] })).toBe(false);
  expect(isStudioLanguages({ defaultLocale: "sv", languages: ["sv", "sv"] })).toBe(false);
});

test("a page is in the language asked for only when the studio writes in it", () => {
  const english: StudioLanguages = { defaultLocale: "en-GB", languages: ["en-GB"] };
  const both: StudioLanguages = { defaultLocale: "sv", languages: ["sv", "en-GB"] };
  expect(studioLocale({ studio: english, wanted: "sv" })).toBe("en-GB");
  expect(studioLocale({ studio: both, wanted: "en-GB" })).toBe("en-GB");
  expect(studioLocale({ studio: both, wanted: null })).toBe("sv");
});

test("browser tags resolve to a supported locale", () => {
  expect(resolveSupportedLocale("sv-SE")).toBe("sv");
  expect(resolveSupportedLocale("en_US")).toBe("en-GB");
  expect(resolveSupportedLocale(null)).toBe("en-GB");
});
