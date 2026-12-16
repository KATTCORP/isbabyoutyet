import { load, swr } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import noirCss from "@/components/designs/noir/noir.css?url";
import { bookingByTokenQuery, useBookingByToken } from "@/lib/bookings";
import { noIndexHeaders, noIndexMeta } from "@/lib/robots";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/booking/$token")({
  // The address is the key to the booking, so the page is nobody else's to
  // keep: never in a shared cache, never indexed, and never sent on as a
  // referrer to the sites it links to.
  headers: () => ({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    ...noIndexHeaders(),
  }),
  // A token that is nobody's answers `null`, which the page says plainly.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      booking: swr(bookingByTokenQuery, { token: opts.params.token }),
    });
    return handles;
  },
  head: () => ({
    links: [{ href: noirCss, rel: "stylesheet" }],
    meta: [
      { title: `${m.booking_meta_title()} · ${m.app_name()}` },
      { content: "no-referrer", name: "referrer" },
      ...noIndexMeta(),
    ],
  }),
  component: BookingStatusPage,
});

function BookingStatusPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  // Live in the browser: marked paid or cancelled by Sofie, it shows here by itself.
  const booking = useBookingByToken(Route.useLoaderData().booking);

  return <BookingStatusView booking={booking} locale={locale} />;
}
