import { createFileRoute } from "@tanstack/react-router";

/** The list alone; the client panel is the sibling route. */
export const Route = createFileRoute("/_auth/studio/$studioId/clients/")({
  component: () => null,
});
