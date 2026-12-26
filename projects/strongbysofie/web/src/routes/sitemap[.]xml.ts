import { createFileRoute } from "@tanstack/react-router";
import { ConvexHttpClient } from "convex/browser";

import { siteOrigin } from "@/lib/site-url";
import { sitemapRoute } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
        return await sitemapRoute(client.query.bind(client), {
          now: Date.now(),
          origin: siteOrigin(),
        });
      },
    },
  },
});
