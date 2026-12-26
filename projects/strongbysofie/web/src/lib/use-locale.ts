import { useRouterState } from "@tanstack/react-router";
import { useLayoutEffect, useSyncExternalStore } from "react";

import { addressLocale } from "@/lib/address-locale";
import { refreshLocale, subscribeToLocale } from "@/lib/paraglide-setup";
import { getLocale } from "@/paraglide/runtime";

/**
 * The page's language, for everything a component formats with it (dates,
 * prices, weekdays, counts) and for what it sends on (a booking's locale).
 *
 * Read from Paraglide's `getLocale()`, the same place `m.*` reads its copy,
 * so a formatted value can never be in another language than the text around
 * it, and re-rendered by `useFollowAddressLocale` when the address
 * switches language. Not route context: a `beforeLoad` snapshot there comes
 * from the server render on hydration (a CDN-cached page rendered in another
 * visitor's language included) and is taken again only by a navigation that
 * runs that `beforeLoad`.
 */
export function useLocale() {
  return useSyncExternalStore(subscribeToLocale, getLocale, getLocale);
}

/**
 * Follows the address's language (`?lang=en`) as the visitor moves between
 * addresses: the header's language link, Back and Forward. For the root
 * route, once. Before the browser paints, so no half of the page is ever
 * seen in the other language. The visitor's own choice, the cookie, is left
 * alone: only the link they press changes that.
 */
export function useFollowAddressLocale() {
  // Renders again when it changes, which runs the effect.
  useRouterState({
    select: (state) =>
      addressLocale({ pathname: state.location.pathname, search: state.location.searchStr }),
  });
  useLayoutEffect(() => {
    // The router writes a new address to the browser in a microtask, queued
    // before this one; `getLocale()` reads it there.
    queueMicrotask(refreshLocale);
  });
}
