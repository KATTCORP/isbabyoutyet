/**
 * A page names its scripts and styles by their content hash, and each deploy
 * only has its own. They are missing when a deploy lands between the page and
 * its scripts, and, for about half a minute after a deploy, when Cloudflare
 * answers one with the new version and the other with the old one. The page then
 * stays without JavaScript, and TanStack Router's own reload never runs.
 *
 * So this runs first, inline: it reloads the page when one of those files fails
 * to load, at most four times, waiting longer each time.
 */

const RELOADS_KEY = "asset-reloads";
const MAX_RELOADS = 4;
const DELAY_STEP_MS = 8000;

type RecoveryOptions = { delayStepMs: number; key: string; maxReloads: number };

/**
 * Sent to the browser as its own source text, so it can't use anything outside
 * it.
 *
 * @internal Exported for tests.
 */
export function recoverMissingAssets(opts: RecoveryOptions) {
  let reloading = false;
  const recover = () => {
    const reloads = Number(sessionStorage.getItem(opts.key));
    // Offline, a reload would replace the page with the browser's error page.
    if (reloading || reloads >= opts.maxReloads || !navigator.onLine) {
      return;
    }
    reloading = true;
    sessionStorage.setItem(opts.key, String(reloads + 1));
    setTimeout(() => location.reload(), reloads * opts.delayStepMs);
  };
  // Such errors don't bubble: listen in the capture phase.
  addEventListener(
    "error",
    (event) => {
      const files = document.querySelectorAll('script[src^="/assets/"], link[href^="/assets/"]');
      if ([...files].some((file) => file === event.target)) {
        recover();
      }
    },
    true,
  );
  // A stylesheet above this script has already loaded, or failed.
  for (const sheet of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="stylesheet"][href^="/assets/"]',
  )) {
    if (sheet.sheet === null) {
      recover();
    }
  }
  // Not at once: a late error must not find the count at zero, and reload forever.
  addEventListener("load", () => {
    setTimeout(() => {
      if (!reloading) {
        sessionStorage.removeItem(opts.key);
      }
    }, opts.delayStepMs);
  });
}

/** Root route `head().scripts` entry. Put it first. */
export function assetRecoveryHeadScripts() {
  const opts = {
    delayStepMs: DELAY_STEP_MS,
    key: RELOADS_KEY,
    maxReloads: MAX_RELOADS,
  } satisfies RecoveryOptions;
  return [{ children: `(${recoverMissingAssets.toString()})(${JSON.stringify(opts)})` }];
}
