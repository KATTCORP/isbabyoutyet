import { createFileRoute, redirect } from "@tanstack/react-router";

/** The API keys moved under Avancerat; old links and bookmarks land there. */
export const Route = createFileRoute("/admin/api-keys")({
  // Synchronous: nothing to wait for before redirecting.
  beforeLoad: () => {
    throw redirect({ replace: true, statusCode: 301, to: "/admin/advanced/api-keys" });
  },
});
