import type { BookingView } from "@strongbysofie/backend/src/bookings";
import { Link } from "@tanstack/react-router";

import { BookingShell } from "@/components/booking/booking-shell";
import { MapsLink, NoirIcon } from "@/components/designs/noir/noir-ui";
import { dayLabel } from "@/lib/admin-bookings";
import {
  courseStartDate,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
} from "@/lib/course-format";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A link that leads nowhere, or to no booking: plainly so, with how to reach Sofie. */
function BookingNotFound() {
  return (
    <section data-booking-not-found="">
      <h1 className="noir-head text-[clamp(2.2rem,9vw,3.25rem)]">{m.booking_not_found_title()}</h1>
      <p className="mt-4">{m.booking_not_found_body()}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className="noir-button" href={`mailto:${CONTACT_EMAIL}`}>
          {m.book_contact_cta()}
          <NoirIcon className="size-4" name="arrow" />
        </a>
        <a className="noir-button noir-button--line" href={INSTAGRAM_URL}>
          {m.home_cta_instagram()}
        </a>
      </div>
    </section>
  );
}

const titles = {
  booked: m.book_done_title,
  cancelled: m.booking_cancelled_title,
  paid: m.booking_paid_title,
} as const satisfies Record<BookingView["status"], () => string>;

/** The line under the heading: thanks, thanks for paying, or what a cancelled booking means. */
function intro(booking: BookingView) {
  const name = booking.participant.name;
  if (booking.status === "paid") {
    return m.booking_paid_body({ name });
  }
  return booking.status === "cancelled"
    ? m.booking_cancelled_body({ email: CONTACT_EMAIL })
    : m.book_done_body({ name });
}

/** Where the booking stands, in a few words. */
function statusLine(booking: BookingView, locale: Locale) {
  if (booking.status === "paid") {
    return booking.paidOn === null
      ? m.admin_booking_status_paid()
      : m.booking_status_paid({ date: dayLabel(booking.paidOn, locale) });
  }
  return booking.status === "cancelled" ? m.booking_status_cancelled() : m.booking_status_booked();
}

/** What happens between booking and the first class; said only while the booking is waiting for its invoice. */
function WhatHappensNext(props: { booking: BookingView }) {
  const booking = props.booking;
  return (
    <>
      <h2 className="noir-head mt-10 text-[1.75rem]">{m.book_done_next()}</h2>
      <ul className="mt-3 grid gap-3">
        <li>{m.book_done_email({ email: booking.participant.email })}</li>
        <li>{m.book_done_invoice()}</li>
        <li>{m.book_done_group_chat()}</li>
        {booking.course.kind === "tjejtraning" ? <li>{m.book_no_babies()}</li> : null}
        <li>{m.book_done_questions({ email: CONTACT_EMAIL })}</li>
      </ul>
    </>
  );
}

function Booking(props: { booking: BookingView; locale: Locale }) {
  const booking = props.booking;
  const course = booking.course;
  return (
    <section
      aria-labelledby="booking-title"
      data-booking-page={booking.reference}
      data-booking-status={booking.status}
    >
      <h1 className="noir-head text-[clamp(2.2rem,9vw,3.25rem)]" id="booking-title">
        {titles[booking.status]()}
      </h1>
      <p className="mt-4">{intro(booking)}</p>

      <dl className="noir-course noir-course__facts noir-book__receipt mt-8">
        <dt>{m.booking_status_label()}</dt>
        <dd className="font-semibold">{statusLine(booking, props.locale)}</dd>
        {booking.receiptNumber === null ? null : (
          <>
            <dt>{m.booking_receipt_label()}</dt>
            <dd className="font-semibold tracking-wider">{booking.receiptNumber}</dd>
          </>
        )}
        <dt>{m.book_done_reference()}</dt>
        <dd className="font-semibold tracking-wider">{booking.reference}</dd>
        <dt>{m.book_done_course()}</dt>
        <dd>
          <span className="block font-semibold">{localized(course.title, props.locale)}</span>
          {isSingleClass(course) ? null : (
            <span className="noir-ash block">
              {m.book_done_starts({
                date: courseStartDate(course, props.locale),
                weeks: course.weeks,
              })}
            </span>
          )}
        </dd>
        <dt>{booking.sessions.length === 1 ? m.book_done_day() : m.book_done_days()}</dt>
        <dd>
          <ul>
            {booking.sessions.map((session) => (
              <li key={session.id}>{sessionDayLabel(course, { locale: props.locale, session })}</li>
            ))}
          </ul>
        </dd>
        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={course.venue} />
        </dd>
        <dt>{booking.status === "paid" ? m.booking_amount_paid() : m.book_done_amount()}</dt>
        <dd className="font-semibold tabular-nums">
          {priceLabel(booking.amountSek, props.locale)}
        </dd>
      </dl>

      {booking.status === "booked" ? <WhatHappensNext booking={booking} /> : null}
      {booking.status === "cancelled" ? null : (
        <p className="noir-book__aside mt-8">{m.booking_keep_link()}</p>
      )}

      <Link className="noir-button mt-8" to="/">
        {m.book_done_home()}
        <NoirIcon className="size-4" name="arrow" />
      </Link>
    </section>
  );
}

/**
 * A booking's own page, `/booking/$token`, which whoever has the link can
 * come back to: what was booked (a single class by its date), what it
 * costs, the reference, and where it stands, live: booked with the invoice
 * to come, paid with the receipt number and the day, or cancelled. `null`
 * is a link to no booking. It shows the name and the email, and never the
 * personnummer, the address or the phone number, which it doesn't have.
 *
 * @internal Exported for tests.
 */
export function BookingStatusView(props: { booking: BookingView | null; locale: Locale }) {
  return (
    <BookingShell>
      {props.booking === null ? (
        <BookingNotFound />
      ) : (
        <Booking booking={props.booking} locale={props.locale} />
      )}
    </BookingShell>
  );
}
