import { CDN_PURGE_APP } from "@isbabyoutyet/backend/src/cacheTags";
import { createFileRoute } from "@tanstack/react-router";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { handleCdnPurge } from "@workspace/cdn-purge";

/**
 * Where Vercel's runtime puts a function's request context, purge API
 * included (`@vercel/functions`' `getContext`, which it doesn't export).
 * Its `dangerouslyDeleteByTag` quietly does nothing without one, so the
 * route checks first and answers `503` rather than claim a purge.
 */
const VERCEL_REQUEST_CONTEXT = Symbol.for("@vercel/request-context");

type VercelRequestContext = {
  get: (() => { purge: object | undefined } | undefined) | undefined;
};

/** Whether this request runs in a Vercel function that can purge its project's CDN. */
function canPurge() {
  const holder: Partial<Record<symbol, VercelRequestContext>> = globalThis;
  return holder[VERCEL_REQUEST_CONTEXT]?.get?.()?.purge !== undefined;
}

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
          deleteByTag: canPurge() ? deleteByTag : null,
          secret: process.env.BETTER_AUTH_SECRET,
        }),
    },
  },
});
