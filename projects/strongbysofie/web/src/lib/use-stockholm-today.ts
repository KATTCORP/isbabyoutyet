import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { useSyncExternalStore } from "react";

/** Nothing to listen to: the day is read again on every render. */
function subscribeToNothing() {
  return () => {};
}

function readToday() {
  return stockholmDate(Date.now());
}

/**
 * Today in Stockholm (`YYYY-MM-DD`), for what a public page decides by the
 * date (a course whose last class has passed is over). The external system
 * is the browser's clock.
 *
 * `rendered` is the day the route's loader read on the server. The server
 * render and hydration use it, so the HTML and the first browser render
 * agree even when the CDN served a copy rendered yesterday; right after
 * hydration the browser's own day replaces it, the way the live queries
 * replace the places left in a cached page.
 */
export function useStockholmToday(rendered: string) {
  return useSyncExternalStore(subscribeToNothing, readToday, () => rendered);
}
