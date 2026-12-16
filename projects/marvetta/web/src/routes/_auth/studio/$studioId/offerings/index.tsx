import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/studio/$studioId/offerings/")({
  component: () => null,
});
