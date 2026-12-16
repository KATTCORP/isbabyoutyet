import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { ClientSheetView } from "@/components/manage/clients/client-sheet";
import { isConvexId } from "@/lib/ids";
import { minuteNow } from "@/lib/now";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { studioErrorCode, withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** One client, in a panel over the list (which keeps its search and sort). */
export const Route = createFileRoute("/_auth/studio/$studioId/clients/$customerId")({
  params: {
    parse: (params) => {
      if (!isConvexId<"customers">(params.customerId)) {
        throw notFound();
      }
      return { customerId: params.customerId };
    },
    stringify: (params) => ({ customerId: params.customerId }),
  },
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles] = await load(opts.context.queryClient, {
      detail: swr(convexQuery(api.clients.get), {
        customerId: opts.params.customerId,
        studioId,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    }).catch((error) => {
      // Not this studio's client (or gone): a 404, not an error page.
      if (studioErrorCode(error.cause) === "NOT_FOUND") {
        throw notFound();
      }
      throw error;
    });
    return { ...handles, now: minuteNow() };
  },
  component: ClientPage,
});

function ClientPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, search, to: "/studio/$studioId/clients" },
  });
  const [detailThenable] = useQuery(convexQuery(api.clients.get), data.detail);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const studio = use(settingsThenable).studio;
  const updateNotes = useMutation(api.clients.updateNotes);

  return (
    <ClientSheetView
      currency={studio.currency}
      detail={use(detailThenable)}
      now={data.now}
      onSaveNotes={async (notes) => {
        await withStudioErrors(() =>
          updateNotes({ customerId: params.customerId, notes, studioId: params.studioId }),
        );
        toast.success(m.client_notes_saved());
      }}
      overlay={overlay}
      studioId={params.studioId}
      timeZone={studio.timeZone}
    >
      <Outlet />
    </ClientSheetView>
  );
}
