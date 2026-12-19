import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

/**
 * The home page's share image at its checksum address
 * (`homeShareImagePath`), cached for good (`cdn-cache.ts`); any other
 * version redirects to the current one.
 */
export const Route = createFileRoute("/og/home/$version")({
  server: {
    handlers: {
      GET: async (opts) => {
        // Loaded here, so resvg and the fonts stay out of every other page's cold start.
        const [drawing, routes] = await Promise.all([
          import("@/lib/og/og-image"),
          import("@/lib/og/share-image-routes"),
        ]);
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await routes.homeShareImageRoute(client.query.bind(client), {
          draw: drawing.renderShareImage,
          now: Date.now(),
          query: new URL(opts.request.url).search,
          version: opts.params.version,
        });
      },
    },
  },
});
