import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { DEFAULT_TIME_ZONE } from "@marvetta/backend/src/timeZone";
import { useMutation } from "convex/react";
import { use } from "react";

import { OnboardingView } from "@/components/manage/onboarding-view";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/**
 * Onboarding: create a studio, then land on its overview with the step
 * that claims its address.
 */
export const Route = createFileRoute("/_auth/studio/new")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
      mine: swr(convexQuery(api.studios.mine), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: m.onboarding_meta_title() }] }),
  component: NewStudioPage,
});

function NewStudioPage() {
  const handles = Route.useLoaderData();
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const navigate = Route.useNavigate();
  const [meThenable] = useQuery(convexQuery(api.profile.get), handles.me);
  const [mineThenable] = useQuery(convexQuery(api.studios.mine), handles.mine);
  const me = use(meThenable);
  const first = use(mineThenable)[0];
  const createStudio = useMutation(api.studios.create);

  return (
    <OnboardingView
      backTo={first ? { name: first.studio.name, studioId: first.studio._id } : null}
      coachName={me?.name ?? ""}
      locale={locale}
      onCreate={async (values) => {
        const created = await withStudioErrors(() => createStudio(values));
        await navigate({
          params: { studioId: created.studioId },
          search: { handle: created.suggestedHandle ?? "" },
          to: "/studio/$studioId/welcome",
        });
      }}
      timeZone={me?.timeZone ?? DEFAULT_TIME_ZONE}
    />
  );
}
