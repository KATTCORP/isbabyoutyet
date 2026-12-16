/**
 * The launch gate's question "is this studio live?", asked of Convex and
 * remembered briefly per server instance, so a busy studio page costs one
 * lookup every {@link LIVE_STUDIO_TTL_MS} rather than one per request. A
 * failed or slow lookup answers `false` (the page stays gated) and isn't
 * remembered, so the next request asks again.
 */
import type { StudioAddress } from "@/lib/launch-gate";

/** @internal exported for tests */
export const LIVE_STUDIO_TTL_MS = 30_000;

/**
 * Longer than Convex should ever take; past it, the page stays gated.
 *
 * @internal exported for tests
 */
export const LIVE_STUDIO_TIMEOUT_MS = 3000;

/** Keeps memory bounded on a long-lived instance. */
const MAX_ENTRIES = 1000;

type Remembered = { expiresAt: number; live: boolean };

function keyOf(address: StudioAddress) {
  return address.kind === "slug" ? `slug:${address.slug}` : `token:${address.token}`;
}

/** `lookup`'s answer, or `null` when it fails or takes longer than the timeout. */
async function answerInTime(lookup: Promise<boolean>): Promise<{ answer: boolean } | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), LIVE_STUDIO_TIMEOUT_MS);
  });
  try {
    return await Promise.race([lookup.then((answer) => ({ answer })), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Wraps `lookup` with the cache, the timeout and the fail-closed answer. */
export function cachedLiveStudioLookup(opts: {
  lookup: (address: StudioAddress) => Promise<boolean>;
  now: () => number;
}) {
  const remembered = new Map<string, Remembered>();
  return async (address: StudioAddress) => {
    const key = keyOf(address);
    const hit = remembered.get(key);
    if (hit && hit.expiresAt > opts.now()) {
      return hit.live;
    }
    const live = await answerInTime(opts.lookup(address));
    if (live === null) {
      return false;
    }
    if (remembered.size >= MAX_ENTRIES) {
      remembered.clear();
    }
    remembered.set(key, { expiresAt: opts.now() + LIVE_STUDIO_TTL_MS, live: live.answer });
    return live.answer;
  };
}
