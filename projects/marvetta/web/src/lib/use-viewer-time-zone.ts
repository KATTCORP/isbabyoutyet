/**
 * The visitor's own time zone, for "18:30 Stockholm · 12:30 your time".
 *
 * External system: the browser's `Intl` time zone. The server can't know
 * it, so the server render (and hydration) sees `null` and the browser
 * renders the second clock right after; `useSyncExternalStore` keeps the
 * two renders from disagreeing. The zone never changes while a page is
 * open, so there is nothing to subscribe to.
 */
import { useSyncExternalStore } from "react";

function subscribe(): () => void {
  return () => {};
}

/** @internal exported for tests */
export function browserTimeZone(): string | null {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
}

function serverTimeZone(): string | null {
  return null;
}

/** The browser's IANA time zone, or null while server-rendering and hydrating. */
export function useViewerTimeZone(): string | null {
  return useSyncExternalStore(subscribe, browserTimeZone, serverTimeZone);
}
