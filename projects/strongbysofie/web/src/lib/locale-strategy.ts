import { addressLocale } from "@/lib/address-locale";
import {
  defineCustomClientStrategy,
  defineCustomServerStrategy,
  isServer,
} from "@/paraglide/runtime";

/** `?lang=` in a page's address, ahead of everything the visitor brings. */
const ADDRESS_STRATEGY = "custom-addressLocale";

let registered = false;

/**
 * Register the address's `?lang=`, used by both SSR and the browser. The
 * cookie and the browser's language after it are Paraglide's own strategies
 * (`vite.config.ts`).
 * Must not import `.server` modules — Vite import-protection mocks those on the client
 * and would otherwise resolve locale to `[import-protection mock]`.
 */
export function registerLocaleStrategy() {
  if (registered) {
    return;
  }
  registered = true;

  defineCustomServerStrategy(ADDRESS_STRATEGY, {
    getLocale: (request) =>
      request === undefined ? undefined : (addressLocale(new URL(request.url)) ?? undefined),
  });

  defineCustomClientStrategy(ADDRESS_STRATEGY, {
    // `window` is missing while a client component renders on the server.
    getLocale: () =>
      isServer || globalThis.window === undefined
        ? undefined
        : (addressLocale(globalThis.location) ?? undefined),
    setLocale: () => {
      // The address keeps its language until a navigation leaves it.
    },
  });
}
