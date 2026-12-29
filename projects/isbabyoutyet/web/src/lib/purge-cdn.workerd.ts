import { exports } from "cloudflare:workers";

/**
 * Drops these tags from Workers Cache, everywhere. Cloudflare takes 5 purges a
 * minute, 25 at once, and says so when it refuses one instead of throwing. The
 * purge route must fail then, or Convex would not try again.
 */
async function deleteByTag(tags: Array<string>) {
  const result = await exports.AnonymousReads.purge(tags);
  if (!result.success) {
    const reasons = result.errors.map((error) => `${error.code} ${error.message}`);
    throw new Error(`Cloudflare did not purge: ${reasons.join("; ")}`);
  }
}

/** `purge-cdn.ts` for Cloudflare Workers. */
export function cdnTagDeleter() {
  return deleteByTag;
}
