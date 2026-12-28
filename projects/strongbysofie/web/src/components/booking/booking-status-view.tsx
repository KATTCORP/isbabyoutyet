import type { BookingView, ConfirmationEmailChange } from "@strongbysofie/backend/src/bookings";
import { swishLink } from "@strongbysofie/backend/src/payment";
import type { PaymentInstructions } from "@strongbysofie/backend/src/payment";
import { Link } from "@tanstack/react-router";
import { cn } from "@workspace/ui/lib/utils";
import { useRef } from "react";

import { OneLine, SessionDay } from "@/components/one-line";
import { BookingCalendarLink } from "@/components/add-to-calendar";
import { EmailFact, FixEmailDialog } from "@/components/booking/booking-confirmation";
import { BookingShell } from "@/components/booking/booking-shell";
import { SwishPay } from "@/components/booking/swish-pay";
import { COURSE_RULE, FACTS, RECEIPT_FACTS } from "@/components/course-card";
import { ASIDE, BUTTON, HEADING, LINE_BUTTON, LineIcon, MapsLink } from "@/components/site-ui";
import { dayLabel } from "@/lib/admin-bookings";
import { courseStartDate, isSingleClass, localized, priceLabel } from "@/lib/course-format";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { useFixEmailDialog } from "@/lib/use-fix-email-dialog";
import { useUndeliveredToast } from "@/lib/use-undelivered-toast";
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

/** The heading: booked from the start, whether or not its confirmation has arrived (`confirmed`). */
function title(booking: BookingView) {
  switch (booking.status) {
    case "paid":
      return m.booking_paid_title();
    case "free":
      return m.booking_free_title();
    case "cancelled":
      return m.booking_cancelled_title();
    case "confirmed":
    case "reserved":
      return m.book_done_title();
  }
}

/** Whether it holds its places and isn't paid yet. */
function isUnpaid(booking: BookingView) {
  return booking.status === "reserved" || booking.status === "confirmed";
}

/** The line under the heading: thanks, thanks for paying, or what a cancelled booking means. */
function intro(booking: BookingView) {
  const name = booking.participant.name;
  if (booking.status === "paid") {
    return m.booking_paid_body({ name });
  }
  if (booking.status === "free") {
    return m.booking_free_body({ name });
  }
  return booking.status === "cancelled"
    ? m.booking_cancelled_body({ email: CONTACT_EMAIL })
    : m.book_done_body({ name });
}

/** Where the booking stands, in a few words. */
function StatusLine(props: { booking: BookingView; locale: Locale }) {
  const booking = props.booking;
  if (booking.status === "paid") {
    if (booking.paidOn === null) {
      return m.admin_booking_status_paid();
    }
    const date = dayLabel(booking.paidOn, props.locale);
    return <OneLine keep={[date]} text={m.booking_status_paid({ date })} />;
  }
  if (booking.status === "free") {
    return m.booking_status_free();
  }
  if (booking.status === "cancelled") {
    return m.booking_status_cancelled();
  }
  if (booking.payment === null) {
    return m.booking_status_booked();
  }
  const date = dayLabel(booking.payment.dueDate, props.locale);
  return <OneLine keep={[date]} text={m.booking_status_booked_pay({ date })} />;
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
 * Swish number saved: the same as the confirmation email says, and with a
 * Swish number a way to open Swish with it all filled in.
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
        <OneLine
          keep={[date, ...(payment.swish === null ? [] : [payment.swish])]}
          text={m.booking_pay_body({
            amount,
            date,
            reference: payment.reference,
            to: payTo(payment),
          })}
        />
      </p>
      {payment.swish === null ? null : (
        <SwishPay link={swishLink({ ...payment, swish: payment.swish })} />
      )}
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
            <dd className="font-semibold tracking-wider whitespace-nowrap">{payment.swish}</dd>
          </>
        )}
        <dt>{m.booking_pay_reference()}</dt>
        <dd className="font-semibold tracking-wider">{payment.reference}</dd>
        <dt>{m.booking_pay_due()}</dt>
        <dd className="font-semibold whitespace-nowrap">{date}</dd>
      </dl>
      <p className={cn(ASIDE, "mt-4")}>{m.booking_pay_receipt()}</p>
    </section>
  );
}

/** What happens between booking and the first class; said only while the booking is waiting to be paid. */
function WhatHappensNext(props: { booking: BookingView; locale: Locale }) {
  const booking = props.booking;
  const dueDate = booking.payment === null ? null : dayLabel(booking.payment.dueDate, props.locale);
  return (
    <>
      <h2 className={`${HEADING} mt-10 text-[1.75rem]`}>{m.book_done_next()}</h2>
      <ul className="mt-3 grid gap-3">
        <li>
          {dueDate === null ? (
            m.book_done_pay_later()
          ) : (
            <OneLine keep={[dueDate]} text={m.booking_pay_next({ date: dueDate })} />
          )}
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

function Booking(props: {
  booking: BookingView;
  locale: Locale;
  onChangeEmail: OnChangeEmail;
  testAddresses: boolean;
}) {
  const booking = props.booking;
  const course = booking.course;
  const phase = isUnpaid(booking) ? booking.confirmation : null;
  const fixButton = useRef<HTMLButtonElement>(null);
  const undeliveredTo = phase === "undelivered" ? booking.participant.email : null;
  const fixDialog = useFixEmailDialog(booking.canChangeEmail ? undeliveredTo : null);
  useUndeliveredToast({
    canChangeEmail: booking.canChangeEmail,
    fixButton,
    fixing: fixDialog.openedFor !== null,
    undeliveredTo,
  });
  const starts = m.book_done_starts({
    date: courseStartDate(course, props.locale),
    weeks: course.weeks,
  });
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

      <dl className={cn(COURSE_RULE, FACTS, RECEIPT_FACTS, "mt-8")}>
        <dt>{m.booking_status_label()}</dt>
        <dd className="font-semibold">
          <StatusLine booking={booking} locale={props.locale} />
        </dd>
        {booking.receiptNumber === null ? null : (
          <>
            <dt>{m.booking_receipt_label()}</dt>
            <dd className="font-semibold tracking-wider">{booking.receiptNumber}</dd>
          </>
        )}
        <dt>{m.book_done_reference()}</dt>
        <dd className="font-semibold tracking-wider">{booking.reference}</dd>
        {phase === null ? null : (
          <EmailFact
            canChangeEmail={booking.canChangeEmail}
            email={booking.participant.email}
            fixButton={fixButton}
            onFix={fixDialog.open}
            phase={phase}
          />
        )}
        <dt>{m.book_done_course()}</dt>
        <dd>
          <span className="block font-semibold">{localized(course.title, props.locale)}</span>
          {isSingleClass(course) ? null : (
            <span className="block text-muted-foreground">
              <OneLine keep={starts.split(" · ")} text={starts} />
            </span>
          )}
        </dd>
        <dt>{booking.sessions.length === 1 ? m.book_done_day() : m.book_done_days()}</dt>
        <dd>
          <ul>
            {booking.sessions.map((session) => (
              <li key={session.id}>
                <SessionDay course={course} locale={props.locale} session={session} />
              </li>
            ))}
          </ul>
        </dd>
        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={course.venue} />
        </dd>
        {booking.status === "free" ? (
          <>
            <dt>{m.booking_amount_free_label()}</dt>
            <dd className="font-semibold">{m.booking_amount_free()}</dd>
          </>
        ) : (
          <>
            <dt>{booking.status === "paid" ? m.booking_amount_paid() : m.book_done_amount()}</dt>
            <dd className="font-semibold tabular-nums">
              {priceLabel(booking.amountSek, props.locale)}
            </dd>
          </>
        )}
      </dl>
      {booking.status === "cancelled" ? null : (
        <BookingCalendarLink
          className="mt-4"
          locale={props.locale}
          sessionIds={booking.sessions.map((session) => session.id)}
          slug={course.slug}
        />
      )}

      {isUnpaid(booking) && booking.payment !== null ? (
        <HowToPay locale={props.locale} payment={booking.payment} />
      ) : null}
      {isUnpaid(booking) ? <WhatHappensNext booking={booking} locale={props.locale} /> : null}
      {booking.status === "cancelled" ? null : (
        <p className={cn(ASIDE, "mt-8")}>{m.booking_keep_link()}</p>
      )}

      <Link className={cn(BUTTON, "mt-8")} to="/">
        {m.book_done_home()}
        <LineIcon className="size-4" name="arrow" />
      </Link>
      <FixEmailDialog
        dialog={fixDialog}
        fixButton={fixButton}
        onChangeEmail={props.onChangeEmail}
        testAddresses={props.testAddresses}
      />
    </section>
  );
}

/**
 * A booking's own page, `/booking/$token`, which whoever has the link can
 * come back to: what was booked (a single class by its date), what it
 * costs, the reference, the booked days for a calendar (unless cancelled),
 * and where it stands, live: booked with how to pay (with its confirmation
 * email's way in the facts, `EmailFact`; not arrived, also a toast,
 * `useUndeliveredToast`), paid with the
 * receipt number and the day, let in for free (nothing to pay, no receipt),
 * or cancelled. `null` is a link to no booking. It shows the name and the
 * email.
 *
 * @internal Exported for tests.
 */
export function BookingStatusView(props: {
  booking: BookingView | null;
  locale: Locale;
  onChangeEmail: OnChangeEmail;
  /** Offer the test-address picker when fixing the address: local dev and previews only. */
  testAddresses: boolean;
}) {
  return (
    <BookingShell toastRoom={props.booking !== null && isUnpaid(props.booking)}>
      {props.booking === null ? (
        <BookingNotFound />
      ) : (
        <Booking
          booking={props.booking}
          locale={props.locale}
          onChangeEmail={props.onChangeEmail}
          testAddresses={props.testAddresses}
        />
      )}
    </BookingShell>
  );
}
