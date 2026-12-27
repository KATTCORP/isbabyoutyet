import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { useSyncExternalStore } from "react";

/** The day is read again on every render, and when someone comes back to the tab or into a field. */
function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  document.addEventListener("focusin", onChange);
  return () => {
    document.removeEventListener("visibilitychange", onChange);
    document.removeEventListener("focusin", onChange);
  };
}

function readToday() {
  return stockholmDate(Date.now());
}

/**
 * Today in Stockholm (`YYYY-MM-DD`), for what a page decides by the
 * date (a course whose last class has passed is over; the latest day a
 * payment can have), also in a tab left open past midnight. The external system
 * is the browser's clock.
 *
 * `rendered` is the day the route's loader read on the server. The server
 * render and hydration use it, so the HTML and the first browser render
 * agree even when the CDN served a copy rendered yesterday; right after
 * hydration the browser's own day replaces it, the way the live queries
 * replace the places left in a cached page.
 */
export function useStockholmToday(rendered: string) {
  return useSyncExternalStore(subscribe, readToday, () => rendered);
}
