import { createFileRoute } from "@tanstack/react-router";

import { noIndexMeta } from "@/lib/robots";

/**
 * The design proposals are kept for reference, not for visitors: every page
 * under `/designs` asks search engines to leave it out.
 */
export const Route = createFileRoute("/designs")({
  head: () => ({ meta: noIndexMeta() }),
});
