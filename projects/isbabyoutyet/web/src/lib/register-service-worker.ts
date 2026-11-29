/**
 * Service-worker registration is application bootstrap work, not render state.
 * Import this module once from the root route.
 *
 * A failed registration is the browser's call, not a bug: in-app browsers
 * (iOS `WKWebView`, Android WebView) and privacy extensions reject it, and
 * the page works without a worker. It is ignored, not reported, so those
 * visitors don't fill Sentry with errors nobody can fix.
 */

/** @internal Keeps this file a module under `noUncheckedSideEffectImports`. */
export const serviceWorkerRegistered = true;

if (globalThis.navigator !== undefined && "serviceWorker" in navigator) {
  try {
    await navigator.serviceWorker.register("/sw.js");
  } catch {
    // Nothing to do: push notifications stay unavailable on this browser.
  }
}
