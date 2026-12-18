import { load, swr } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "convex/react";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { bookingByTokenQuery, useBookingByToken } from "@/lib/bookings";
import { noIndexHeaders, noIndexMeta } from "@/lib/robots";
import { showTestAddresses } from "@/lib/test-addresses";
import { useLocale } from "@/lib/use-locale";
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
    meta: [
      { title: `${m.booking_meta_title()} · ${m.app_name()}` },
      { content: "no-referrer", name: "referrer" },
      ...noIndexMeta(),
    ],
  }),
  component: BookingStatusPage,
});

function BookingStatusPage() {
  const locale = useLocale();
  const { token } = Route.useParams();
  // Live in the browser: its confirmation's progress, and Sofie marking it paid or cancelled.
  const booking = useBookingByToken(Route.useLoaderData().booking);
  const changeEmail = useMutation(api.bookings.changeConfirmationEmail);

  return (
    <BookingStatusView
      booking={booking}
      locale={locale}
      onChangeEmail={async (email) => await changeEmail({ email, token })}
      testAddresses={showTestAddresses}
    />
  );
}
