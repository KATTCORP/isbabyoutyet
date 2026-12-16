import { expect, test } from "vitest";

import { withTag } from "@/components/manage/offerings/offering-form";
import { nextSessionDefault } from "@/components/manage/offerings/offering-sessions";
import {
  currencySymbol,
  inputToOre,
  isOfferingKind,
  missingLanguage,
  oreToInput,
  priceLabel,
  weeklyRuleLabel,
} from "@/components/manage/offerings/offering-text";
import { FIXTURE_NOW, OFFERINGS, SESSIONS, STOCKHOLM } from "@/test/studioFixtures";

test("prices go between öre and what the coach types", () => {
  expect(oreToInput(20_000)).toBe("200");
  expect(oreToInput(18_950)).toBe("189.50");
  expect(inputToOre(" 1 200 ")).toBe(120_000);
  expect(inputToOre("189,5")).toBe(18_950);
  expect(inputToOre("12.345")).toBeNull();
  expect(inputToOre("free")).toBeNull();
  expect(currencySymbol("GBP")).toBe("£");
  expect(priceLabel({ currency: "GBP", kind: "pt", priceOre: 4500 })).toBe("£45 per session");
});

test("kinds, levels, rules and missing languages read from API values", () => {
  expect(isOfferingKind("course")).toBe(true);
  expect(isOfferingKind("retreat")).toBe(false);
  expect(weeklyRuleLabel(OFFERINGS.women)).toBe("Every Thursday at 18:00");
  expect(weeklyRuleLabel(OFFERINGS.intro)).toBeNull();
  const both = ["sv", "en"] as const satisfies ReadonlyArray<"en" | "sv">;
  expect(missingLanguage({ sides: both, title: { en: "Both", sv: "Båda" } })).toBeNull();
  expect(missingLanguage({ sides: both, title: { en: "", sv: "" } })).toBeNull();
  expect(missingLanguage({ sides: both, title: { en: "", sv: "Bara svenska" } })).toBe("en");
  // A studio writing in one language is never missing the other.
  expect(missingLanguage({ sides: ["sv"], title: { en: "", sv: "Bara svenska" } })).toBeNull();
});

test("new dates start a week after the last session, never before tomorrow", () => {
  expect(nextSessionDefault({ now: FIXTURE_NOW, sessions: [], timeZone: STOCKHOLM })).toEqual({
    date: "2026-12-16",
    time: "18:00",
  });
  expect(
    nextSessionDefault({
      now: FIXTURE_NOW,
      sessions: [SESSIONS.introWednesday],
      timeZone: STOCKHOLM,
    }),
  ).toEqual({ date: "2026-12-23", time: "19:00" });
  expect(
    nextSessionDefault({
      now: FIXTURE_NOW,
      sessions: [SESSIONS.beginnersLastWeek],
      timeZone: STOCKHOLM,
    }),
  ).toEqual({ date: "2026-12-16", time: "18:30" });
});

test("a typed tag is tidied, split on commas, and kept unique and within the limit", () => {
  expect(withTag({ tag: "  open   mat ", tags: [] })).toEqual(["open mat"]);
  expect(withTag({ tag: "Sparring, , kids", tags: ["sparring"] })).toEqual(["sparring", "kids"]);
  expect(withTag({ tag: "x".repeat(40), tags: [] })).toEqual(["x".repeat(30)]);
  const ten = Array.from({ length: 10 }, (_, index) => `tag-${index}`);
  expect(withTag({ tag: "one more", tags: ten })).toEqual(ten);
  expect(withTag({ tag: "", tags: ["a"] })).toEqual(["a"]);
});
