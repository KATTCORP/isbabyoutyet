import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

import { readLocaleCookie } from "@/lib/locale-strategy";
import { mapLanguageTag } from "@/lib/map-language-tag";
import type { Locale } from "@/paraglide/runtime";

/**
 * The language a visitor picked with the language buttons (the
 * `PARAGLIDE_LOCALE` cookie), or null when they never did. Studio pages
 * render in this, else in the studio's own language; the browser's
 * `Accept-Language` doesn't count there.
 */
export function localeChoiceFromCookie(cookieHeader: string | null | undefined): Locale | null {
  return mapLanguageTag(readLocaleCookie(cookieHeader) ?? "");
}

/**
 * {@link localeChoiceFromCookie} for the request being rendered: its
 * `Cookie` header on the server, `document.cookie` in the browser. The
 * router hands it to loaders as `context.localeChoice`.
 */
export const requestLocaleChoice = createIsomorphicFn()
  .server(() => localeChoiceFromCookie(getRequestHeader("cookie")))
  .client(() => localeChoiceFromCookie(document.cookie));
