import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { CancelBookingDialogView } from "@/components/manage/schedule/cancel-dialogs";
import { formatMoney } from "@/lib/format";
import { isConvexId } from "@/lib/ids";
import { notFoundIfMissing } from "@/lib/not-found";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** Cancel one booking with a refund choice, over the session's panel. */
export const Route = createFileRoute(
  "/_auth/studio/$studioId/schedule/$sessionId/bookings/$bookingId/cancel",
)({
  params: {
    parse: (params) => {
      if (!isConvexId<"bookings">(params.bookingId)) {
        throw notFound();
      }
      return { bookingId: params.bookingId };
    },
    stringify: (params) => ({ bookingId: params.bookingId }),
  },
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles, data] = await load(opts.context.queryClient, {
      detail: swr(convexQuery(api.schedule.session), {
        sessionId: opts.params.sessionId,
        studioId,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    }).catch(notFoundIfMissing);
    if (!data.detail.roster.some((entry) => entry.booking._id === opts.params.bookingId)) {
      throw notFound();
    }
    return handles;
  },
  component: CancelBookingPage,
  // The panel underneath still shows the session; the dialog just doesn't open.
  notFoundComponent: () => null,
});

function CancelBookingPage() {
  const handles = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: {
      params: { sessionId: params.sessionId, studioId: params.studioId },
      search,
      to: "/studio/$studioId/schedule/$sessionId",
    },
  });
  const [detailThenable] = useQuery(convexQuery(api.schedule.session), handles.detail);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), handles.settings);
  const currency = use(settingsThenable).studio.currency;
  // The loader checked the booking is on this roster (cancelled ones stay
  // on it), so this is exactly one entry.
  const entries = use(detailThenable).roster.filter(
    (candidate) => candidate.booking._id === params.bookingId,
  );
  const cancelBooking = useMutation(api.roster.cancelBooking);

  return entries.map((entry) => (
    <CancelBookingDialogView
      currency={currency}
      entry={entry}
      key={entry.booking._id}
      onSubmit={async (refund) => {
        const result = await withStudioErrors(() =>
          cancelBooking({ bookingId: params.bookingId, refund, studioId: params.studioId }),
        );
        toast.success(
          result.refundedOre > 0
            ? m.roster_booking_cancelled_refund({
                amount: formatMoney({ currency, ore: result.refundedOre }),
              })
            : m.roster_booking_cancelled(),
        );
        overlay.close();
      }}
      overlay={overlay}
    />
  ));
}
