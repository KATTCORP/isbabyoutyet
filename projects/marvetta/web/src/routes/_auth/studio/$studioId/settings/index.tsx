import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { StudioDetailsView } from "@/components/manage/settings/studio-details-view";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Settings → Studio: name, language, clock, story, location and contact. */
export const Route = createFileRoute("/_auth/studio/$studioId/settings/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      settings: swr(convexQuery(api.studios.settings), { studioId: opts.params.studioId }),
    });
    return handles;
  },
  component: StudioSettingsPage,
});

function StudioSettingsPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const updateSettings = useMutation(api.studios.updateSettings);

  return (
    <StudioDetailsView
      onSave={async (settings) => {
        await withStudioErrors(() => updateSettings({ settings, studioId: params.studioId }));
        toast.success(m.settings_saved());
      }}
      settings={use(settingsThenable)}
    />
  );
}
