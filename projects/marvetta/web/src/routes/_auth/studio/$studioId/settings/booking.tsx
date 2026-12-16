import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { BookingView } from "@/components/manage/settings/booking-view";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Settings → Booking: going live in early access, the cancellation window, and pausing booking. */
export const Route = createFileRoute("/_auth/studio/$studioId/settings/booking")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      settings: swr(convexQuery(api.studios.settings), { studioId: opts.params.studioId }),
    });
    return handles;
  },
  component: BookingSettingsPage,
});

function BookingSettingsPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const updateSettings = useMutation(api.studios.updateSettings);
  const setBookingState = useMutation(api.studios.setBookingState);
  const setLive = useMutation(api.studios.setLive);
  const [changingState, startChange] = useTransition();
  const [changingLive, startLiveChange] = useTransition();

  return (
    <BookingView
      changingLive={changingLive}
      changingState={changingState}
      onSave={async (settings) => {
        await withStudioErrors(() => updateSettings({ settings, studioId: params.studioId }));
        toast.success(m.settings_saved());
      }}
      onSetBookingState={(bookingState) => {
        startChange(async () => {
          await withStudioErrors(() => setBookingState({ bookingState, studioId: params.studioId }))
            .then(() => {
              toast.success(
                bookingState === "paused"
                  ? m.settings_booking_paused_toast()
                  : m.settings_booking_opened_toast(),
              );
            })
            .catch((error) => {
              toast.error(error.message);
            });
        });
      }}
      onSetLive={(live) => {
        startLiveChange(async () => {
          await withStudioErrors(() => setLive({ live, studioId: params.studioId }))
            .then(() => {
              toast.success(live ? m.settings_live_on_toast() : m.settings_live_off_toast());
            })
            .catch((error) => {
              toast.error(error.message);
            });
        });
      }}
      settings={use(settingsThenable)}
    />
  );
}
