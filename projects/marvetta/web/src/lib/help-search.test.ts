import { expect, test } from "vitest";

import { HELP_ARTICLES } from "@/content/help";
import { searchHelp } from "@/lib/help-search";

function slugs(query: string, locale: "en-GB" | "sv") {
  return searchHelp(HELP_ARTICLES, { locale, query }).map((article) => article.slug);
}

test("finds articles by their title or summary, in the page's language", () => {
  expect(slugs("waiting", "en-GB")).toContain("waiting-lists");
  expect(slugs("köer", "sv")).toContain("waiting-lists");
  // English words don't match Swedish copy.
  expect(slugs("waiting", "sv")).toEqual([]);
});

test("every word must match, in any case, with or without accents", () => {
  expect(slugs("COURSE", "en-GB")).toContain("courses");
  expect(slugs("calendar course", "en-GB")).toEqual(["courses", "add-to-calendar"]);
  expect(slugs("calendar single file", "en-GB")).toEqual(["add-to-calendar"]);
  expect(slugs("aterbetalning", "sv")).toContain("cancellations-and-refunds");
});

test("a blank query finds nothing", () => {
  expect(slugs("   ", "en-GB")).toEqual([]);
  expect(slugs("zebra", "en-GB")).toEqual([]);
});
