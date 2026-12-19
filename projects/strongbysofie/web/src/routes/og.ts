import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { renderShareImage } from "@/lib/og/og-image";
import { homeShareImageRoute } from "@/lib/og/share-image-routes";

/**
 * The home page's share image at a fixed address: `/og`, or `/og?lang=en`.
 * Always a `307` to the current checksum address (never cached), so a link
 * to it always shows the courses as they are now.
 */
export const Route = createFileRoute("/og")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await homeShareImageRoute(client.query.bind(client), {
          draw: renderShareImage,
          now: Date.now(),
          version: new URL(opts.request.url).searchParams.get("lang") ?? "sv",
        });
      },
    },
  },
});
