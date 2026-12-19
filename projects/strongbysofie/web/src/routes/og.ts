import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

/**
 * The home page's share image at a fixed address: `/og`, or `/og?lang=en`.
 * Always a `307` to the current checksum address (never cached), so a link
 * to it always shows the courses as they are now.
 */
export const Route = createFileRoute("/og")({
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
          // The language is the version: never a current checksum, so always a redirect.
          query: "",
          version: new URL(opts.request.url).searchParams.get("lang") ?? "sv",
        });
      },
    },
  },
});
