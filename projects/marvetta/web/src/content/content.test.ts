import { describe, expect, test } from "vitest";
import { THEME_KEYS } from "@marvetta/backend/src/studioOptions";

import { ABOUT } from "@/content/about";
import { FAQ } from "@/content/faq";
import { HELP_ARTICLES, helpArticle } from "@/content/help";
import { HELP_CATEGORIES } from "@/content/help/types";
import { PRIVACY, TERMS } from "@/content/legal";
import {
  KRAFT_CLIENTS,
  KRAFT_NEW_CLIENTS,
  KRAFT_UPCOMING,
  THEME_SHOWCASE,
  themedStudio,
} from "@/content/showcase";
import type { ContentDocument } from "@/content/types";
import { locales } from "@/paraglide/runtime";

function sectionIds(document: ContentDocument): Array<string> {
  return document.sections.map((section) => section.id);
}

describe("help articles", () => {
  test("there are 10–15, with unique slugs, and every category has some", () => {
    expect(HELP_ARTICLES.length).toBeGreaterThanOrEqual(10);
    expect(HELP_ARTICLES.length).toBeLessThanOrEqual(15);
    const slugs = HELP_ARTICLES.map((article) => article.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const category of HELP_CATEGORIES) {
      expect(HELP_ARTICLES.some((article) => article.category === category)).toBe(true);
    }
  });

  test.each(HELP_ARTICLES.map((article) => [article.slug, article] as const))(
    "%s is written in both languages, with sections and working links",
    (_slug, article) => {
      for (const locale of locales) {
        const text = article.text[locale];
        expect(text.title).not.toBe("");
        expect(text.summary).not.toBe("");
        expect(text.sections.length).toBeGreaterThan(0);
        expect(new Set(sectionIds(text)).size).toBe(text.sections.length);
      }
      expect(article.text.sv.sections).toHaveLength(article.text["en-GB"].sections.length);
      for (const related of article.related) {
        expect(helpArticle(related)?.slug).toBe(related);
      }
      expect(article.related).not.toContain(article.slug);
      expect(article.related.length).toBeGreaterThan(0);
      expect(article.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    },
  );

  test("an unknown slug is no article", () => {
    expect(helpArticle("nope")).toBeNull();
  });
});

describe("the FAQ and the long pages", () => {
  test("both languages have the same groups and questions, and help links resolve", () => {
    expect(FAQ.sv.map((group) => group.items.length)).toEqual(
      FAQ["en-GB"].map((group) => group.items.length),
    );
    for (const locale of locales) {
      for (const group of FAQ[locale]) {
        for (const item of group.items) {
          expect(item.question).not.toBe("");
          if (item.help) {
            expect(helpArticle(item.help)).not.toBeNull();
          }
        }
      }
    }
  });

  test("about, terms and privacy have both languages", () => {
    for (const document of [ABOUT, TERMS, PRIVACY]) {
      expect(document.sv.sections).toHaveLength(document["en-GB"].sections.length);
    }
    expect(TERMS["en-GB"].sections.map((section) => section.heading)).toContain("Bookings");
  });
});

describe("the showcase", () => {
  test("Kraft's week: classes coming up, new clients among all clients", () => {
    expect(KRAFT_UPCOMING.map((session) => session.kind)).toEqual(["class", "class", "class"]);
    expect(KRAFT_UPCOMING.map((session) => session.availability)).toEqual(["open", "full", "open"]);
    for (const client of KRAFT_NEW_CLIENTS) {
      expect(KRAFT_CLIENTS).toContain(client);
    }
  });

  test("every theme has a studio, in its own theme and accent", () => {
    expect(new Set(THEME_SHOWCASE.map((entry) => entry.theme))).toEqual(new Set(THEME_KEYS));
    const sunrise = themedStudio(THEME_SHOWCASE[2]);
    expect(sunrise).toMatchObject({ accent: "rose", name: "Mjuk Mamma", theme: "sunrise" });
    expect(sunrise.location?.city).toBe("Uppsala");
  });
});
