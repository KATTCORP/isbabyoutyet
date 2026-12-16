import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { editorStudio } from "@/components/manage/offerings/editor-studio";
import { NewOfferingView } from "@/components/manage/offerings/offering-editor";
import { isOfferingKind } from "@/components/manage/offerings/offering-text";
import { openOverlayLink, useRouteOverlay } from "@/lib/overlay-nav";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** A new class, course or PT, over the list; saving makes a draft and opens it. */
export const Route = createFileRoute("/_auth/studio/$studioId/offerings/new/$kind")({
  params: {
    parse: (params) => {
      if (!isOfferingKind(params.kind)) {
        throw notFound();
      }
      return { kind: params.kind };
    },
    stringify: (params) => ({ kind: params.kind }),
  },
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      settings: swr(convexQuery(api.studios.settings), { studioId: opts.params.studioId }),
    });
    return handles;
  },
  component: NewOfferingPage,
});

function NewOfferingPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, search, to: "/studio/$studioId/offerings" },
  });
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const studio = use(settingsThenable).studio;
  const create = useMutation(api.offerings.create);

  return (
    <NewOfferingView
      kind={params.kind}
      onCreate={async (input) => {
        const offeringId = await withStudioErrors(() =>
          create({ kind: params.kind, offering: input, studioId: params.studioId }),
        );
        toast.success(m.offering_created());
        // The draft's editor takes this overlay's place in history.
        await navigate({
          ...openOverlayLink({
            params: { offeringId, studioId: params.studioId },
            search,
            to: "/studio/$studioId/offerings/$offeringId",
          }),
          replace: true,
        });
      }}
      overlay={overlay}
      studio={editorStudio(studio)}
    />
  );
}
