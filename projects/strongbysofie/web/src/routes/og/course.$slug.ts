import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { renderShareImage } from "@/lib/og/og-image";
import { courseShareImageRoute } from "@/lib/og/share-image-routes";

/**
 * A course's share image at a fixed address: `/og/course/<slug>`, or with
 * `?lang=en`. Always a `307` to the current checksum address (never cached).
 */
export const Route = createFileRoute("/og/course/$slug")({
  server: {
    handlers: {
      GET: async (opts) => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await courseShareImageRoute(client.query.bind(client), {
          draw: renderShareImage,
          now: Date.now(),
          ref: opts.params.slug,
          version: new URL(opts.request.url).searchParams.get("lang") ?? "sv",
        });
      },
    },
  },
});
