/**
 * Carries the launch gate's verdict (`launch-gate.ts`) from the server to the
 * browser. The request middleware hands it to the root loader as server
 * context; the root renders it onto `<html>` as data attributes, and when the
 * loader runs again in the browser (a language switch invalidates it) it
 * reads them back, since only the server can check the cookie.
 */
import type { LaunchState } from "@/lib/launch-gate";

type LaunchAttributes = {
  "data-gated": "true" | "false";
  "data-unlocked": "true" | "false";
};

/** The `<html>` attributes for `launch`; none without one. */
export function launchAttributes(launch: LaunchState | null): Partial<LaunchAttributes> {
  if (!launch) {
    return {};
  }
  return {
    "data-gated": launch.gated ? "true" : "false",
    "data-unlocked": launch.unlocked ? "true" : "false",
  };
}

/** What the server rendered onto `<html>`, or `null` outside a browser or without it. */
export function launchFromDocument(): LaunchState | null {
  const data = globalThis.document?.documentElement.dataset;
  if (data?.["gated"] === undefined) {
    return null;
  }
  return { gated: data["gated"] === "true", unlocked: data["unlocked"] === "true" };
}

/**
 * Whether this visitor gets the coming-soon page instead of the site: the
 * gate is up and they have no early access. Without a verdict (tests, a
 * page rendered before the gate existed) they get the site.
 */
export function isComingSoon(launch: LaunchState | null) {
  return launch !== null && launch.gated && !launch.unlocked;
}

/** Whether to show the "early access, not public yet" bar: the gate is up and they're in. */
export function isEarlyAccessPreview(launch: LaunchState | null) {
  return launch !== null && launch.gated && launch.unlocked;
}
