import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { useAction, useMutation } from "convex/react";
import { use } from "react";

import { EmptyState } from "@/components/admin/admin-ui";
import { AdminBookingView } from "@/components/admin/booking-view";
import { buttonVariants } from "@workspace/ui/components/button";
import { bookingFilter, bookingFilterSearch } from "@/lib/booking-filter";
import { downloadReceipts, loadReceiptPdf } from "@/lib/download-receipts";
import { useIdlePreload } from "@/lib/use-idle-preload";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/bookings/$reference")({
  // The filter of the list she came from, for the way back.
  validateSearch: bookingFilterSearch,
  // Both answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      booking: swr(convexQuery(api.bookings.byReference), { reference: opts.params.reference }),
      receiptCounters: swr(convexQuery(api.bookings.receiptCounters), {}),
    });
    // The day a payment is dated by default: today, in Stockholm.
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
  const printable = useAction(api.receipts.printable);
  useIdlePreload(loadReceiptPdf);

  if (!booking) {
    return (
      <EmptyState body={m.admin_booking_missing_body()} title={m.admin_booking_missing()}>
        <Link
          className={buttonVariants({ className: "h-11", variant: "secondary" })}
          to="/admin/bookings"
        >
          {m.admin_bookings_clear_filter()}
        </Link>
      </EmptyState>
    );
  }
  return (
    <AdminBookingView
      actions={{
        onCancel: async (bookingId) => {
          await cancel({ bookingId });
        },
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
