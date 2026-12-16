/**
 * A studio's content languages as the editors use them: which sides of
 * coach-written `{ en, sv }` text to show, main language first. A studio
 * writing in one language gets one plain field; both get side-by-side
 * fields (or tabs). Text on a side that's turned off stays stored.
 */
import type { SupportedLocale } from "@marvetta/backend/src/i18n";

/** One side of coach-written `{ en, sv }` text. */
export type Side = "en" | "sv";

function sideOf(locale: SupportedLocale): Side {
  return locale === "sv" ? "sv" : "en";
}

/** The sides to edit, the main language's first. */
export function contentSides(studio: {
  defaultLocale: SupportedLocale;
  languages: ReadonlyArray<SupportedLocale>;
}): Array<Side> {
  const main = sideOf(studio.defaultLocale);
  const others = studio.languages.map(sideOf).filter((side) => side !== main);
  return [main, ...new Set(others)];
}
