import { Link } from "@tanstack/react-router";

import { OneLine } from "@/components/one-line";
import { BookingStatusBadge } from "@/components/admin/admin-ui";
import { momentLabel, summaryDays } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import { bookingSearch } from "@/lib/booking-filter";
import type { BookingFilter } from "@/lib/booking-filter";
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
 * booking's own page, where everything about it is and where it is marked
 * paid or cancelled.
 */
export function BookingRow(props: {
  booking: BookingSummary;
  /** The list's filter, for the way back to it; `null` in lists on other pages. */
  filter: BookingFilter | null;
  locale: Locale;
}) {
  const booking = props.booking;
  return (
    <li data-booking-row={booking.reference}>
      <Link
        className="block p-4 hover:bg-card"
        params={{ reference: booking.reference }}
        // Not when in view, as other links: a page holds what the participant wrote
        // about her health, which isn't fetched for a whole list.
        preload="intent"
        search={props.filter === null ? {} : bookingSearch(props.filter)}
        to="/admin/bookings/$reference"
      >
        <RowBody booking={booking} locale={props.locale} />
      </Link>
    </li>
  );
}
