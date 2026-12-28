import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { useAction, useMutation } from "convex/react";
import { use } from "react";

import { AdminBookingView, BookingMissingView } from "@/components/admin/booking-view";
import { bookingFilter, bookingFilterSearch } from "@/lib/booking-filter";
import { downloadReceipts, loadReceiptPdf } from "@/lib/download-receipts";
import { useIdlePreload } from "@/lib/use-idle-preload";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/bookings/$reference")({
  // Never fetched ahead: it holds what participants wrote about their health, and
  // links are preloaded when merely in view. Its data waits for the page to be opened.
  preload: false,
  // The filter of the list she came from, for the way back.
  validateSearch: bookingFilterSearch,
  // Both answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      booking: swr(convexQuery(api.bookings.byReference), { reference: opts.params.reference }),
      receiptCounters: swr(convexQuery(api.bookings.receiptCounters), {}),
    });
    // The latest day a payment can be dated, until the browser's own clock takes over.
    return { ...handles, today: stockholmDate(Date.now()) };
  },
  head: (opts) => ({
    meta: [
      {
        title: `${m.admin_booking_page_title({ reference: opts.params.reference })} · ${m.app_name()}`,
      },
    ],
  }),
  component: BookingPage,
});

function BookingPage() {
  const locale = useLocale();
  const filter = bookingFilter(Route.useSearch());
  const loaded = Route.useLoaderData();
  const [bookingThenable] = useQuery(convexQuery(api.bookings.byReference), loaded.booking);
  const [countersThenable] = useQuery(
    convexQuery(api.bookings.receiptCounters),
    loaded.receiptCounters,
  );
  const booking = use(bookingThenable);
  const receiptCounters = use(countersThenable) ?? [];
  const markPaid = useMutation(api.bookings.markPaid);
  const cancel = useMutation(api.bookings.cancel);
  const letInFree = useMutation(api.bookings.letInFree);
  const printable = useAction(api.receipts.printable);
  useIdlePreload(loadReceiptPdf);

  if (!booking) {
    return <BookingMissingView filter={filter} />;
  }
  return (
    <AdminBookingView
      actions={{
        onCancel: async (bookingId) => {
          await cancel({ bookingId });
        },
        onLetInFree: (bookingId) => letInFree({ bookingId }),
        onMarkPaid: (args) => markPaid(args),
        receiptCounters,
        today: loaded.today,
      }}
      booking={booking}
      filter={filter}
      // A fresh payment form for each booking, so its values never carry over.
      key={booking.id}
      locale={locale}
      onDownloadReceipts={async (request) => {
        await downloadReceipts(request, printable);
      }}
    />
  );
}
