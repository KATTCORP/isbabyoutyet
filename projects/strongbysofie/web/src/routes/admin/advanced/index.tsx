import { createFileRoute, redirect } from "@tanstack/react-router";

/** Avancerat opens on its first tab, the activity log. */
export const Route = createFileRoute("/admin/advanced/")({
  beforeLoad: () => {
    throw redirect({ replace: true, to: "/admin/advanced/activity" });
  },
});
