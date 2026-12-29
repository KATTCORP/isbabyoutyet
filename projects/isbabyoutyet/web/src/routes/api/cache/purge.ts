import { CDN_PURGE_APP } from "@isbabyoutyet/backend/src/cacheTags";
import { createFileRoute } from "@tanstack/react-router";
import { handleCdnPurge } from "@workspace/cdn-purge";

import { cdnTagDeleter } from "#purge-cdn";
import { sharedSecret } from "@/lib/shared-secret";

/**
 * The backend's cache purge (`backend/convex/cacheInvalidation.ts`): `POST`
 * with a bearer token derived from the secret both have ({@link sharedSecret}),
 * and `{ "tags": [...] }`. See `@workspace/cdn-purge`.
 */
export const Route = createFileRoute("/api/cache/purge")({
  server: {
    handlers: {
      POST: async (opts) =>
        await handleCdnPurge(opts.request, {
          app: CDN_PURGE_APP,
          deleteByTag: cdnTagDeleter(),
          secret: sharedSecret(),
        }),
    },
  },
});
