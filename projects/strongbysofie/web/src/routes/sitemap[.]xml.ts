import { createFileRoute } from "@tanstack/react-router";

import { sitemapXml } from "@/lib/robots";
import { siteOrigin } from "@/lib/site-url";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        new Response(sitemapXml(siteOrigin()), {
          headers: {
            "Cache-Control": "public, max-age=3600",
            "Content-Type": "application/xml; charset=utf-8",
          },
        }),
    },
  },
});
