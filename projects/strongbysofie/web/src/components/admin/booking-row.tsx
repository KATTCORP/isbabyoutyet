import { Link } from "@tanstack/react-router";

import { OneLine } from "@/components/one-line";
import { BookingStatusBadge } from "@/components/admin/admin-ui";
import { DownloadReceiptButton } from "@/components/admin/download-receipts-button";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { momentLabel, summaryDays } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import { localized, priceLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

function RowBody(props: { booking: BookingSummary; locale: Locale }) {
  const booking = props.booking;
  const booked = momentLabel(booking.createdAt, props.locale);
  const days = summaryDays(booking, props.locale);
  return (
    <>
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{booking.participant.name}</span>
        <BookingStatusBadge status={booking.status} />
      </span>
      <span className="mt-1 block text-sm">
        {localized(booking.course.title, props.locale)}
        {booking.course.deleted ? m.admin_bookings_course_deleted() : null}
      </span>
      <span className="block text-sm text-muted-foreground">
        <OneLine keep={days.split(", ")} text={days} />
      </span>
      <span className="mt-1 block text-sm text-muted-foreground">
        <OneLine
          keep={[booked]}
          text={m.admin_bookings_row_meta({
            amount: priceLabel(booking.amountSek, props.locale),
            booked,
            reference: booking.reference,
          })}
        />
      </span>
    </>
  );
}

/**
 * One booking in a list across courses: who, which course and days, the
 * amount, the reference and where the payment stands. It leads to the
 * booking's own card on its course's page, where everything about it is and
 * where it is marked paid or cancelled. A booking of a deleted course has no
 * such page, so it is only shown, with its receipt to download on the
 * bookings page.
 */
export function BookingRow(props: {
  booking: BookingSummary;
  locale: Locale;
  /** `null` in lists that don't offer a deleted course's receipts. */
  onDownloadReceipts: OnDownloadReceipts | null;
}) {
  const booking = props.booking;
  return (
    <li data-booking-row={booking.reference}>
      {booking.course.deleted ? (
        <div className="block p-4">
          <RowBody booking={booking} locale={props.locale} />
          {booking.receiptNumber === null || props.onDownloadReceipts === null ? null : (
            <div className="mt-3">
              <DownloadReceiptButton bookingId={booking.id} onDownload={props.onDownloadReceipts} />
            </div>
          )}
        </div>
      ) : (
        <Link
          className="block p-4 hover:bg-card"
          hash={booking.reference}
          params={{ courseId: booking.course.id }}
          to="/admin/courses/$courseId/bookings"
        >
          <RowBody booking={booking} locale={props.locale} />
        </Link>
      )}
    </li>
  );
}
