import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { renderShareImage } from "@/lib/og/og-image";
import { homeShareImageRoute } from "@/lib/og/share-image-routes";

/**
 * The home page's share image: the courses coming up (`homeShareImagePath`
 * names the current address). Cached as `cdn-cache.ts` says: until a public
 * course changes.
 */
export const Route = createFileRoute("/og/home/$version")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await homeShareImageRoute(client.query.bind(client), {
          draw: renderShareImage,
          now: Date.now(),
          version: opts.params.version,
        });
      },
    },
  },
});
