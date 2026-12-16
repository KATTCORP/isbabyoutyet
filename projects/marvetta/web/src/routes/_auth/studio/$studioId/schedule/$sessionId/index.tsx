import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/studio/$studioId/schedule/$sessionId/")({
  component: () => null,
});
