import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

/**
 * A course's share image at its checksum address (`courseShareImagePath`),
 * for its booking page, cached for good (`cdn-cache.ts`); any other version
 * or an old slug redirects to the current one.
 */
export const Route = createFileRoute("/og/course/$slug/$version")({
  server: {
    handlers: {
      GET: async (opts) => {
        // Loaded here, so resvg and the fonts stay out of every other page's cold start.
        const [drawing, routes] = await Promise.all([
          import("@/lib/og/og-image"),
          import("@/lib/og/share-image-routes"),
        ]);
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await routes.courseShareImageRoute(client.query.bind(client), {
          draw: drawing.renderShareImage,
          now: Date.now(),
          query: new URL(opts.request.url).search,
          ref: opts.params.slug,
          version: opts.params.version,
        });
      },
    },
  },
});
