import { createFileRoute } from "@tanstack/react-router";

import { robotsTxt } from "@/lib/robots";
import { siteOrigin } from "@/lib/site-url";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(robotsTxt(siteOrigin()), {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
          },
        }),
    },
  },
});
