import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { LookView } from "@/components/manage/settings/look-view";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Settings → Look: theme and accent, previewed live. */
export const Route = createFileRoute("/_auth/studio/$studioId/settings/look")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      settings: swr(convexQuery(api.studios.settings), { studioId: opts.params.studioId }),
    });
    return handles;
  },
  component: LookPage,
});

function LookPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const updateSettings = useMutation(api.studios.updateSettings);

  return (
    <LookView
      onSave={async (settings) => {
        await withStudioErrors(() => updateSettings({ settings, studioId: params.studioId }));
        toast.success(m.settings_saved());
      }}
      settings={use(settingsThenable)}
    />
  );
}
