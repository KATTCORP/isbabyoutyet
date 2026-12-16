/**
 * The help centre's search: the visitor's words against each article's
 * title and summary in the page's language, in the browser (15 articles
 * need no index). The query lives in the URL (`/help?q=`).
 */
import type { HelpArticle } from "@/content/help/types";
import type { Locale } from "@/paraglide/runtime";

/** Lowercase, without accents, so "cafe" finds "café" (and "a" finds "å"). */
function fold(text: string): string {
  return text
    .normalize("NFKD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Articles whose title or summary contains every word of `query`, in their
 * original order. A blank query matches nothing (the index shows
 * categories instead).
 */
export function searchHelp(
  articles: ReadonlyArray<HelpArticle>,
  opts: { locale: Locale; query: string },
): Array<HelpArticle> {
  const words = fold(opts.query).split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  return articles.filter((article) => {
    const text = article.text[opts.locale];
    const haystack = fold(`${text.title} ${text.summary}`);
    return words.every((word) => haystack.includes(word));
  });
}
