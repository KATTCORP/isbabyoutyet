import { overwriteSetLocale, setLocale as paraglideSetLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

const persistLocale = paraglideSetLocale;

/**
 * Paraglide's getLocale() calls `setLocale(resolved, { reload: false })` on the
 * first client resolve. That stamps PARAGLIDE_LOCALE from the browser language
 * and then permanently wins over Accept-Language.
 *
 * Cookie persistence should only happen for an explicit user choice: a press
 * on the header's language link ({@link storeLocaleChoice}).
 */
overwriteSetLocale((newLocale, options) => {
  if (options?.reload === false) {
    return;
  }
  return persistLocale(newLocale, options);
});

const localeListeners = new Set<() => void>();

/**
 * Calls `listener` whenever the page's language may have changed; returns the unsubscribe.
 * `useLocale` re-renders through this.
 */
export function subscribeToLocale(listener: () => void) {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

/** Re-renders every `useLocale` reader whose language changed, all at once. */
export function refreshLocale() {
  for (const listener of localeListeners) {
    listener();
  }
}

/**
 * Keeps an explicit choice of language in the cookie, without reloading the
 * document, and shows it wherever the address names no language.
 */
export function storeLocaleChoice(locale: Locale) {
  void persistLocale(locale, { reload: false });
  refreshLocale();
}
