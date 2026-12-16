import { createFileRoute } from "@tanstack/react-router";

import { robotsResponse } from "@/lib/crawl";

/** Crawl rules: see `robotsTxt`. */
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () => robotsResponse(),
    },
  },
});
