import { dangerouslyDeleteByTag } from "@vercel/functions";
import { canPurgeOnVercel } from "@workspace/cdn-purge";

/**
 * Drops these tags from the CDN at once: the next request renders afresh,
 * so nobody gets a page from before the change.
 */
async function deleteByTag(tags: Array<string>) {
  await dangerouslyDeleteByTag(tags, { revalidationDeadlineSeconds: 0 });
}

/**
 * How to drop tags from Vercel's CDN, or `null` outside a Vercel function,
 * where it would quietly do nothing. On Cloudflare Workers, `#purge-cdn`
 * (`imports` in `package.json`) is `purge-cdn.workerd.ts`.
 */
export function cdnTagDeleter() {
  return canPurgeOnVercel() ? deleteByTag : null;
}
