import { useRouter } from "@tanstack/react-router";
import { useLayoutEffect } from "react";

/**
 * Turns on CSS smooth scrolling (`html.smooth-scroll` in `src/styles/app.css`)
 * once the app has mounted, for links within a page. Lives in lib so the
 * effect may own that class on `<html>`.
 *
 * Until then scrolls snap, so the browser's own jump to a `#hash` while the
 * page loads (and its scroll restore on refresh) lands at once instead of
 * animating down from the top. They snap too while the router goes to another
 * page, so a link to a place on it (a booking's card) opens right there.
 */
const smoothScrollClass = "smooth-scroll";

export function useSmoothScrollAfterMount() {
  const router = useRouter();
  useLayoutEffect(() => {
    const classes = document.documentElement.classList;
    classes.add(smoothScrollClass);
    const stopBefore = router.subscribe("onBeforeLoad", (event) => {
      classes.toggle(smoothScrollClass, !event.pathChanged);
    });
    // The router has scrolled by now: it subscribed to this first, when it was made.
    const stopAfter = router.subscribe("onRendered", () => {
      classes.add(smoothScrollClass);
    });
    return () => {
      stopBefore();
      stopAfter();
      classes.remove(smoothScrollClass);
    };
  }, [router]);
}
