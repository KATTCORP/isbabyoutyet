import { useEffect } from "react";

/**
 * Fetches code a page will probably need, once the page is up and the
 * browser has nothing better to do. Lives in lib so the effect may own the
 * browser's idle queue (a timer where there is none, as in older Safari).
 *
 * `load` must be the same function on every render. If it fails, nothing is
 * said: whoever needs the code loads it again and reports it then.
 */
export function useIdlePreload(load: () => Promise<object>) {
  useEffect(() => {
    const preload = () => {
      load().catch(() => {});
    };
    if ("requestIdleCallback" in globalThis) {
      const idle = window.requestIdleCallback(preload);
      return () => {
        window.cancelIdleCallback(idle);
      };
    }
    const timer = setTimeout(preload, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [load]);
}
