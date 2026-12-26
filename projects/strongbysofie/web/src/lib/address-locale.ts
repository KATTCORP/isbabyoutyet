import type { AnySchema, SearchMiddleware } from "@tanstack/react-router";

import { isLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

/**
 * The language in an address: `?lang=en` or `?lang=sv` on any page decides
 * the language, ahead of the visitor's cookie and `Accept-Language`, on the
 * server and in the browser (`locale-strategy.ts`). The header's language
 * link names it on every page, and the site's links keep it
 * (`keepAddressLocale`). Without it an address is in the visitor's
 * language, and Swedish to a crawler, which has neither. The pages search
 * engines may list have an English address of their own by it, `/?lang=en`
 * and `/book/<slug>?lang=en`.
 */
const LANG_PARAM = "lang";

/** Not pages: `/calendar` and `/og` read their own `?lang=`, and the rest have no language. */
const NOT_A_PAGE = /^\/(?:_serverFn|api|calendar|og)(?:\/|$)/;

/** The parts of a `URL` or `window.location` that decide its language. */
export type PageAddress = Pick<URL, "pathname" | "search">;

/** The language a page's address asks for, or `null` for none (or one the site doesn't have). */
export function addressLocale(address: PageAddress): Locale | null {
  // Read for every message a page shows, so the common case is one comparison.
  if (address.search === "" || NOT_A_PAGE.test(address.pathname)) {
    return null;
  }
  const lang = new URLSearchParams(address.search).get(LANG_PARAM);
  return isLocale(lang) ? lang : null;
}

/**
 * The language a route's parsed search names, or `null`. For the
 * `loaderDeps` of a route whose loader makes text (`getLocale()`), or a
 * switch of language in place wouldn't run it again.
 */
export function searchLocale(search: AnySchema): Locale | null {
  const lang = LANG_PARAM in search ? search[LANG_PARAM] : null;
  return isLocale(lang) ? lang : null;
}

/**
 * The root route's search middleware: a link or a navigation from an
 * address that names its language leads to one that does too, so English
 * pages link to English ones and a visitor stays in the language. A
 * language the link names itself (the header's language link) wins, and one
 * the site doesn't have isn't passed on.
 */
export const keepAddressLocale: SearchMiddleware<AnySchema> = (opts) => {
  const next = opts.next(opts.search);
  const current = searchLocale(opts.search);
  return LANG_PARAM in next || current === null ? next : { ...next, [LANG_PARAM]: current };
};

/** `href`, a path on this site, without its language. */
export function withoutAddressLocale(href: string) {
  const url = new URL(href, "http://localhost");
  url.searchParams.delete(LANG_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** A page's own address in a language: `/book/x` in Swedish, `/book/x?lang=en` in English. */
export function localizedPath(path: string, locale: Locale) {
  switch (locale) {
    case "sv":
      return path;
    case "en":
      return `${path}?${LANG_PARAM}=${locale}`;
    default: {
      const _exhaustive: never = locale;
      return _exhaustive;
    }
  }
}

/** One of a page's languages, as `hreflang` names it. */
export type LocaleAlternate = {
  readonly hrefLang: Locale | "x-default";
  readonly path: string;
};

/**
 * Every address of a page, itself included, as search engines want them on
 * each of the addresses. Someone who speaks neither language gets the bare
 * one, which picks for them.
 */
export function localeAlternates(path: string): ReadonlyArray<LocaleAlternate> {
  return [
    { hrefLang: "sv", path: localizedPath(path, "sv") },
    { hrefLang: "en", path: localizedPath(path, "en") },
    { hrefLang: "x-default", path },
  ];
}
