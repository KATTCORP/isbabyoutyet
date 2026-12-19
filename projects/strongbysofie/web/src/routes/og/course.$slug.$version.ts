import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { renderShareImage } from "@/lib/og/og-image";
import { courseShareImageRoute } from "@/lib/og/share-image-routes";

/**
 * A course's share image, for its booking page (`courseShareImagePath`
 * names the current address). Cached as `cdn-cache.ts` says: until a public
 * course changes.
 */
export const Route = createFileRoute("/og/course/$slug/$version")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await courseShareImageRoute(client.query.bind(client), {
          draw: renderShareImage,
          now: Date.now(),
          ref: opts.params.slug,
          version: opts.params.version,
        });
      },
    },
  },
});
