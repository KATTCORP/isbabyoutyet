import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { CancelSessionDialogView } from "@/components/manage/schedule/cancel-dialogs";
import { formatMoney } from "@/lib/format";
import { notFoundIfMissing } from "@/lib/not-found";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Cancel the whole session, over its panel. */
export const Route = createFileRoute("/_auth/studio/$studioId/schedule/$sessionId/cancel")({
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles] = await load(opts.context.queryClient, {
      detail: swr(convexQuery(api.schedule.session), {
        sessionId: opts.params.sessionId,
        studioId,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    }).catch(notFoundIfMissing);
    return handles;
  },
  component: CancelSessionPage,
});

function CancelSessionPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: { params, search, to: "/studio/$studioId/schedule/$sessionId" },
  });
  const [detailThenable] = useQuery(convexQuery(api.schedule.session), handles.detail);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const currency = use(settingsThenable).studio.currency;
  const cancelSession = useMutation(api.roster.cancelSession);

  return (
    <CancelSessionDialogView
      currency={currency}
      detail={use(detailThenable)}
      onSubmit={async (reason) => {
        const result = await withStudioErrors(() =>
          cancelSession({ reason, sessionId: params.sessionId, studioId: params.studioId }),
        );
        toast.success(
          m.roster_session_cancelled_toast({
            amount: formatMoney({ currency, ore: result.refundedOre }),
            count: result.cancelledBookings,
          }),
        );
        overlay.close();
      }}
      overlay={overlay}
    />
  );
}
