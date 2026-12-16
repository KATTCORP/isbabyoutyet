import { createFileRoute } from "@tanstack/react-router";

import { isLaunchGateOn } from "@/lib/launch-gate";
import { serveSitemap } from "@/lib/sitemap";

/** For search engines: only `/` while gated; then the marketing pages, help articles and studios. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        serveSitemap({ gated: isLaunchGateOn({ dev: import.meta.env.DEV, env: process.env }) }),
    },
  },
});
