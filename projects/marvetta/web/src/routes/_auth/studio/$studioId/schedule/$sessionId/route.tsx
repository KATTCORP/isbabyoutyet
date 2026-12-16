import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { SessionGoneView, SessionSheetView } from "@/components/manage/schedule/session-sheet";
import { isConvexId } from "@/lib/ids";
import { notFoundIfMissing } from "@/lib/not-found";
import { minuteNow } from "@/lib/now";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { showAttendance } from "@/lib/roster-optimistic";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/**
 * One session's panel over the schedule: roster, attendance, payments and
 * the waiting list. Its dialogs (cancel a booking, cancel the session) are
 * child routes rendered inside it.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/schedule/$sessionId")({
  params: {
    parse: (params) => {
      if (!isConvexId<"sessions">(params.sessionId)) {
        throw notFound();
      }
      return { sessionId: params.sessionId };
    },
    stringify: (params) => ({ sessionId: params.sessionId }),
  },
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles] = await load(opts.context.queryClient, {
      detail: swr(convexQuery(api.schedule.session), {
        sessionId: opts.params.sessionId,
        studioId,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    }).catch(notFoundIfMissing);
    return { ...handles, now: minuteNow() };
  },
  component: SessionPage,
  notFoundComponent: SessionGone,
});

/** A session link that no longer leads anywhere: say so in the panel. */
function SessionGone() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, search, to: "/studio/$studioId/schedule" },
  });
  return <SessionGoneView overlay={overlay} />;
}

function SessionPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, search, to: "/studio/$studioId/schedule" },
  });
  const [detailThenable] = useQuery(convexQuery(api.schedule.session), data.detail);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const settings = use(settingsThenable);
  const setAttendance = useMutation(api.roster.setAttendance).withOptimisticUpdate(showAttendance);
  const markOrderPaid = useMutation(api.roster.markOrderPaid);
  const promoteFromWaitlist = useMutation(api.roster.promoteFromWaitlist);
  const studioId = params.studioId;

  return (
    <SessionSheetView
      accent={settings.studio.accent}
      currency={settings.studio.currency}
      detail={use(detailThenable)}
      location={settings.studio.location}
      now={data.now}
      onMarkPaid={async (orderId) => {
        await withStudioErrors(() => markOrderPaid({ orderId, studioId }))
          .then(() => {
            toast.success(m.roster_marked_paid());
          })
          .catch((error) => {
            toast.error(error.message);
          });
      }}
      onPromote={async (entryId) => {
        await withStudioErrors(() => promoteFromWaitlist({ entryId, studioId }))
          .then(() => {
            toast.success(m.roster_promoted());
          })
          .catch((error) => {
            toast.error(error.message);
          });
      }}
      onSetAttendance={(change) => {
        void withStudioErrors(() => setAttendance({ ...change, studioId })).catch((error) => {
          toast.error(error.message);
        });
      }}
      overlay={overlay}
      search={search}
      studioId={studioId}
    >
      <Outlet />
    </SessionSheetView>
  );
}
