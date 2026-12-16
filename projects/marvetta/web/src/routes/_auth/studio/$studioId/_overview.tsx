import { load, swr, useInfiniteQuery, useQuery } from "@raf-query/react";
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { convexPaginatedQuery, convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { DAY_MS } from "@marvetta/backend/src/zonedTime";
import { useMutation } from "convex/react";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { DashboardView } from "@/components/manage/dashboard-view";
import { minuteNow } from "@/lib/now";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

const NEW_CLIENTS = 5;

/**
 * The studio's overview, and the layout its overlays (the welcome step)
 * open over.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/_overview")({
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const now = minuteNow();
    const [handles] = await load(opts.context.queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
      newClients: swr(convexPaginatedQuery(api.clients.list), {
        args: { order: "newest", studioId },
        numItems: NEW_CLIENTS,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
      stats: swr(convexQuery(api.dashboard.stats), { now, studioId }),
      upcoming: swr(convexQuery(api.schedule.range), {
        from: now,
        studioId,
        to: now + 7 * DAY_MS,
      }),
    });
    return { ...handles, now };
  },
  head: () => ({ meta: [{ title: m.dashboard_meta_title() }] }),
  component: OverviewPage,
});

function OverviewPage() {
  const data = Route.useLoaderData();
  const [meThenable] = useQuery(convexQuery(api.profile.get), data.me);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const [statsThenable] = useQuery(convexQuery(api.dashboard.stats), data.stats);
  const [upcomingThenable] = useQuery(convexQuery(api.schedule.range), data.upcoming);
  const [clientsThenable] = useInfiniteQuery(
    convexPaginatedQuery(api.clients.list),
    data.newClients,
  );
  const me = use(meThenable);
  const settings = use(settingsThenable);
  const clients = use(clientsThenable);
  const setBookingState = useMutation(api.studios.setBookingState);
  const [resuming, startResume] = useTransition();

  return (
    <>
      <DashboardView
        coachName={me?.name ?? ""}
        newClients={clients.pages[0]?.page ?? []}
        now={data.now}
        onResumeBooking={() => {
          startResume(async () => {
            await withStudioErrors(() =>
              setBookingState({ bookingState: "open", studioId: settings.studio._id }),
            )
              .then(() => {
                toast.success(m.dashboard_resumed());
              })
              .catch((error) => {
                toast.error(error.message);
              });
          });
        }}
        resuming={resuming}
        settings={settings}
        stats={use(statsThenable)}
        upcoming={use(upcomingThenable)}
      />
      <Outlet />
    </>
  );
}
