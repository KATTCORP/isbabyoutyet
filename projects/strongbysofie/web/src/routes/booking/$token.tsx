import { load, swr } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "convex/react";

import { BookingStatusView } from "@/components/booking/booking-status-view";
import { bookingByTokenQuery, useBookingByToken } from "@/lib/bookings";
import { noIndexHeaders, noIndexMeta } from "@/lib/robots";
import { absoluteUrl, siteOrigin } from "@/lib/site-url";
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
  // Live in the browser: the Swish payment, its confirmation's progress, and Sofie cancelling it.
  const booking = useBookingByToken(Route.useLoaderData().booking);
  const giveEmail = useMutation(api.bookings.giveEmail);
  const retryPayment = useMutation(api.bookings.retryPayment);

  return (
    <BookingStatusView
      booking={booking}
      // Whole, for Swish to send the payer back here.
      callbackUrl={absoluteUrl(`/booking/${token}`, siteOrigin())}
      locale={locale}
      onGiveEmail={async (email) => await giveEmail({ email, token })}
      onRetry={async () => await retryPayment({ token })}
      testAddresses={showTestAddresses}
    />
  );
}
