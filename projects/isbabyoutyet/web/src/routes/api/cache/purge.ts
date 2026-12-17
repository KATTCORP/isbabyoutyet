import { CDN_PURGE_APP } from "@isbabyoutyet/backend/src/cacheTags";
import { createFileRoute } from "@tanstack/react-router";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { canPurgeOnVercel, handleCdnPurge } from "@workspace/cdn-purge";

/**
 * Drops these tags from the CDN at once: the next request renders afresh,
 * so nobody gets a page from before the change.
 */
async function deleteByTag(tags: Array<string>) {
  await dangerouslyDeleteByTag(tags, { revalidationDeadlineSeconds: 0 });
}

/**
 * The backend's cache purge (`backend/convex/cacheInvalidation.ts`): `POST`
 * with a bearer token derived from `BETTER_AUTH_SECRET`, which both have,
 * and `{ "tags": [...] }`. See `@workspace/cdn-purge`.
 */
export const Route = createFileRoute("/api/cache/purge")({
  server: {
    handlers: {
      POST: async (opts) =>
        await handleCdnPurge(opts.request, {
          app: CDN_PURGE_APP,
          // Without a Vercel request context the purge would quietly do nothing.
          deleteByTag: canPurgeOnVercel() ? deleteByTag : null,
          secret: process.env.BETTER_AUTH_SECRET,
        }),
    },
  },
});
