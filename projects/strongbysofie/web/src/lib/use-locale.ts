import { useSyncExternalStore } from "react";

import { subscribeToLocale } from "@/lib/paraglide-setup";
import { getLocale } from "@/paraglide/runtime";

/**
 * The page's language, for everything a component formats with it (dates,
 * prices, weekdays, counts) and for what it sends on (a booking's locale).
 *
 * Read from Paraglide's `getLocale()`, the same place `m.*` reads its copy,
 * so a formatted value can never be in another language than the text around
 * it, and re-rendered by `setLocaleInPlace` when the header button
 * switches language. Not route context: a `beforeLoad` snapshot there comes
 * from the server render on hydration (a CDN-cached page rendered in another
 * visitor's language included) and is taken again only by a navigation that
 * runs that `beforeLoad`.
 */
export function useLocale() {
  return useSyncExternalStore(subscribeToLocale, getLocale, getLocale);
}
