import { load, swr } from "@raf-query/react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";

/**
 * `/studio`, where sign-in lands: the coach's first studio, or onboarding
 * when they have none yet.
 */
export const Route = createFileRoute("/_auth/studio/")({
  loader: async (opts) => {
    const [, data] = await load(opts.context.queryClient, {
      mine: swr(convexQuery(api.studios.mine), {}),
    });
    const first = data.mine[0];
    if (!first) {
      throw redirect({ replace: true, to: "/studio/new" });
    }
    throw redirect({
      params: { studioId: first.studio._id },
      replace: true,
      to: "/studio/$studioId",
    });
  },
});
