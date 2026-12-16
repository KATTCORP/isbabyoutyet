import type { Bilingual, ContentDocument } from "@/content/types";

/** The help centre's shelves, in the order the index shows them. */
export const HELP_CATEGORIES = [
  "getting-started",
  "offerings",
  "bookings",
  "running",
  "clients",
  "coming",
] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

/** A help article: a document per language, filed under a category. */
export type HelpArticle = {
  /** Who it is written for. */
  audience: "client" | "coach";
  category: HelpCategory;
  /** Slugs of articles to read next. */
  related: ReadonlyArray<string>;
  /** The article's address under `/help/` (the same in both languages). */
  slug: string;
  text: Bilingual<ContentDocument>;
  /** When the article was last checked against the product, `YYYY-MM-DD`. */
  updated: string;
};
