import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { WebsiteView } from "@/components/manage/settings/website-view";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Settings → Website: bio, highlights, FAQ and testimonials in both languages. */
export const Route = createFileRoute("/_auth/studio/$studioId/settings/website")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      settings: swr(convexQuery(api.studios.settings), { studioId: opts.params.studioId }),
    });
    return handles;
  },
  component: WebsitePage,
});

function WebsitePage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const updatePage = useMutation(api.studios.updatePage);

  return (
    <WebsiteView
      onSave={async (page) => {
        await withStudioErrors(() => updatePage({ page, studioId: params.studioId }));
        toast.success(m.settings_saved());
      }}
      settings={use(settingsThenable)}
    />
  );
}
