import type { BookingView, ConfirmationEmailChange } from "@strongbysofie/backend/src/bookings";
import type { PaymentInstructions } from "@strongbysofie/backend/src/payment";
import { Link } from "@tanstack/react-router";
import { cn } from "@workspace/ui/lib/utils";

import { BookingCalendarLink } from "@/components/add-to-calendar";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { BookingShell } from "@/components/booking/booking-shell";
import { CancelledClasses, COURSE_RULE, FACTS, RECEIPT_FACTS } from "@/components/course-card";
import { ASIDE, BUTTON, HEADING, LINE_BUTTON, LineIcon, MapsLink } from "@/components/site-ui";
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
      <h1 className={`${HEADING} text-[clamp(2.2rem,9vw,3.25rem)]`}>
        {m.booking_not_found_title()}
      </h1>
      <p className="mt-4">{m.booking_not_found_body()}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className={BUTTON} href={`mailto:${CONTACT_EMAIL}`}>
          {m.book_contact_cta()}
          <LineIcon className="size-4" name="arrow" />
        </a>
        <a className={LINE_BUTTON} href={INSTAGRAM_URL}>
          {m.home_cta_instagram()}
        </a>
      </div>
    </section>
  );
}

/** The heading: booked only once the confirmation has arrived (`confirmed`); reserved until then. */
function title(booking: BookingView) {
  if (booking.status !== "cancelled" && booking.nothingLeft) {
    return m.booking_class_cancelled_title();
  }
  switch (booking.status) {
    case "paid":
      return m.booking_paid_title();
    case "cancelled":
      return m.booking_cancelled_title();
    case "confirmed":
      return m.book_done_title();
    case "reserved":
      return m.booking_pending_title();
  }
}

/** Whether it holds its places and isn't paid yet. */
function isUnpaid(booking: BookingView) {
  return booking.status === "reserved" || booking.status === "confirmed";
}

/** The line under the heading: thanks, thanks for paying, or what a cancelled booking means. */
function intro(booking: BookingView) {
  const name = booking.participant.name;
  if (booking.status !== "cancelled" && booking.nothingLeft) {
    return m.booking_class_cancelled_body({ email: CONTACT_EMAIL });
  }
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
  if (booking.status === "cancelled") {
    return m.booking_status_cancelled();
  }
  if (booking.status === "reserved") {
    return booking.payment === null
      ? m.booking_status_reserved()
      : m.booking_status_reserved_pay({ date: dayLabel(booking.payment.dueDate, locale) });
  }
  return booking.payment === null
    ? m.booking_status_booked()
    : m.booking_status_booked_pay({ date: dayLabel(booking.payment.dueDate, locale) });
}

/** "bankgiro 123-4567 eller Swish 123 456 78 90", or just the one there is. */
function payTo(payment: PaymentInstructions) {
  const ways = [
    ...(payment.bankgiro === null ? [] : [m.booking_pay_to_bankgiro({ number: payment.bankgiro })]),
    ...(payment.swish === null ? [] : [m.booking_pay_to_swish({ number: payment.swish })]),
  ];
  return ways.join(` ${m.booking_pay_or()} `);
}

/**
 * How to pay, while the booking waits for it and Sofie has a bankgiro or
 * Swish number saved: the same as the confirmation email says.
 */
function HowToPay(props: { locale: Locale; payment: PaymentInstructions }) {
  const payment = props.payment;
  const amount = priceLabel(payment.amountSek, props.locale);
  const date = dayLabel(payment.dueDate, props.locale);
  return (
    <section aria-labelledby="booking-pay" className="mt-10" data-booking-payment="">
      <h2 className={`${HEADING} text-[1.75rem]`} id="booking-pay">
        {m.booking_pay_title()}
      </h2>
      <p className="mt-3">
        {m.booking_pay_body({ amount, date, reference: payment.reference, to: payTo(payment) })}
      </p>
      <dl className={cn(COURSE_RULE, FACTS, RECEIPT_FACTS, "mt-5")}>
        <dt>{m.booking_pay_amount()}</dt>
        <dd className="font-semibold tabular-nums">{amount}</dd>
        {payment.bankgiro === null ? null : (
          <>
            <dt>{m.booking_pay_bankgiro()}</dt>
            <dd className="font-semibold tracking-wider">{payment.bankgiro}</dd>
          </>
        )}
        {payment.swish === null ? null : (
          <>
            <dt>{m.booking_pay_swish()}</dt>
            <dd className="font-semibold tracking-wider">{payment.swish}</dd>
          </>
        )}
        <dt>{m.booking_pay_reference()}</dt>
        <dd className="font-semibold tracking-wider">{payment.reference}</dd>
        <dt>{m.booking_pay_due()}</dt>
        <dd className="font-semibold">{date}</dd>
      </dl>
      <p className={cn(ASIDE, "mt-4")}>{m.booking_pay_receipt()}</p>
    </section>
  );
}

/** What happens between booking and the first class; said only while the booking is waiting to be paid. */
function WhatHappensNext(props: { booking: BookingView; locale: Locale }) {
  const booking = props.booking;
  return (
    <>
      <h2 className={`${HEADING} mt-10 text-[1.75rem]`}>{m.book_done_next()}</h2>
      <ul className="mt-3 grid gap-3">
        <li>
          {booking.payment === null
            ? m.book_done_invoice()
            : m.booking_pay_next({ date: dayLabel(booking.payment.dueDate, props.locale) })}
        </li>
        <li>{m.book_done_group_chat()}</li>
        {booking.course.kind === "tjejtraning" ? <li>{m.book_no_babies()}</li> : null}
        <li>{m.book_done_questions({ email: CONTACT_EMAIL })}</li>
      </ul>
    </>
  );
}

/** Another address for a confirmation that didn't arrive (`bookings.changeConfirmationEmail`). */
type OnChangeEmail = (email: string) => Promise<ConfirmationEmailChange>;

function Booking(props: { booking: BookingView; locale: Locale; onChangeEmail: OnChangeEmail }) {
  const booking = props.booking;
  const course = booking.course;
  return (
    <section
      aria-labelledby="booking-title"
      data-booking-page={booking.reference}
      data-booking-status={booking.status}
    >
      <h1 className={`${HEADING} text-[clamp(2.2rem,9vw,3.25rem)]`} id="booking-title">
        {title(booking)}
      </h1>
      <p className="mt-4">{intro(booking)}</p>
      {booking.cancelledClasses.length === 0 ? null : (
        <section
          aria-labelledby="booking-cancelled-classes"
          className={cn(ASIDE, "mt-6")}
          data-booking-cancelled-classes=""
        >
          <h2 className="font-semibold" id="booking-cancelled-classes">
            {m.booking_cancelled_classes_title()}
          </h2>
          <CancelledClasses
            course={{ cancelledClasses: booking.cancelledClasses, sessions: booking.sessions }}
            locale={props.locale}
          />
        </section>
      )}
      {isUnpaid(booking) && !booking.nothingLeft ? (
        <BookingConfirmation
          canChangeEmail={booking.canChangeEmail}
          email={booking.participant.email}
          onChangeEmail={props.onChangeEmail}
          phase={booking.confirmation}
          reference={booking.reference}
        />
      ) : null}

      <dl className={cn(COURSE_RULE, FACTS, RECEIPT_FACTS, "mt-8")}>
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
            <span className="block text-muted-foreground">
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
      {booking.status === "cancelled" || booking.nothingLeft ? null : (
        <BookingCalendarLink
          className="mt-4"
          sessionIds={booking.sessions.map((session) => session.id)}
          slug={course.slug}
        />
      )}

      {isUnpaid(booking) && booking.payment !== null ? (
        <HowToPay locale={props.locale} payment={booking.payment} />
      ) : null}
      {isUnpaid(booking) && !booking.nothingLeft ? (
        <WhatHappensNext booking={booking} locale={props.locale} />
      ) : null}
      {booking.status === "cancelled" ? null : (
        <p className={cn(ASIDE, "mt-8")}>{m.booking_keep_link()}</p>
      )}

      <Link className={cn(BUTTON, "mt-8")} to="/">
        {m.book_done_home()}
        <LineIcon className="size-4" name="arrow" />
      </Link>
    </section>
  );
}

/**
 * A booking's own page, `/booking/$token`, which whoever has the link can
 * come back to: what was booked (a single class by its date), what it
 * costs, the reference, the booked days for a calendar (unless cancelled),
 * and where it stands, live: booked with the invoice
 * to come (and its confirmation email on its way, delivered, or not
 * arrived with a way to fix the address: `BookingConfirmation`), paid with
 * the receipt number and the day, or cancelled. `null`
 * is a link to no booking. It shows the name and the email, and never the
 * personnummer or the address, which it doesn't have.
 *
 * @internal Exported for tests.
 */
export function BookingStatusView(props: {
  booking: BookingView | null;
  locale: Locale;
  onChangeEmail: OnChangeEmail;
}) {
  return (
    <BookingShell>
      {props.booking === null ? (
        <BookingNotFound />
      ) : (
        <Booking
          booking={props.booking}
          locale={props.locale}
          onChangeEmail={props.onChangeEmail}
        />
      )}
    </BookingShell>
  );
}
