import { formatPhone } from "@strongbysofie/backend/src/phone";
import { isEmailProblem } from "@strongbysofie/backend/src/emailDeliveries";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { BookingStatusBadge, Fact, TEXT_LINK } from "@/components/admin/admin-ui";
import { CancelBookingButton, MarkPaidForm } from "@/components/admin/booking-actions";
import type { BookingActions } from "@/components/admin/booking-actions";
import { DownloadReceiptButton } from "@/components/admin/download-receipts-button";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { OneLine } from "@/components/one-line";
import {
  dayLabel,
  emailStatusLabel,
  momentLabel,
  paymentMethodLabel,
  sentEmailLabel,
  summaryDays,
} from "@/lib/admin-bookings";
import type { BookingEmail, OpenedBooking } from "@/lib/admin-bookings";
import { bookingSearch } from "@/lib/booking-filter";
import type { BookingFilter } from "@/lib/booking-filter";
import { localized, priceLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const CARD = "rounded-lg border border-border bg-card p-4 sm:p-5";

/** A link easy to hit with a thumb, that takes no more room than its text. */
const TALL_LINK = "-my-2.5 inline-flex min-h-11 items-center";

const FACT_LINK = `${TALL_LINK} break-all underline underline-offset-4`;

/**
 * "Bekräftelse: levererad", "Notis till sofie@…: skickad": each email the
 * booking sent and where it stands. One that didn't arrive is in the
 * destructive colour, with Resend's reason, so Sofie reaches out another way.
 */
function BookingEmails(props: { emails: ReadonlyArray<BookingEmail>; locale: Locale }) {
  if (props.emails.length === 0) {
    return m.admin_bookings_emails_none();
  }
  return (
    <ul className="space-y-1">
      {props.emails.map((email) => {
        const problem = isEmailProblem(email.status);
        return (
          <li
            className={problem ? "font-semibold text-destructive" : undefined}
            data-email={email.kind}
            data-email-status={email.status}
            key={`${email.kind}-${email.to}-${email.statusAt}`}
          >
            {m.admin_sent_email_line({
              email: sentEmailLabel(email),
              status: emailStatusLabel(email),
            })}
            <span className="block text-xs font-normal whitespace-nowrap text-muted-foreground">
              {momentLabel(email.statusAt, props.locale)}
            </span>
            {(problem || email.status === "retrying") && email.problem !== null ? (
              <span className="block text-xs font-normal">{email.problem}</span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * What a reference that is no booking's shows, with the way back to the list.
 *
 * @internal Exported for tests.
 */
export function BookingMissingView(props: { filter: BookingFilter }) {
  return (
    <section className="space-y-4">
      <h1 className="font-display text-4xl uppercase sm:text-5xl">{m.admin_booking_missing()}</h1>
      <p className="text-muted-foreground">{m.admin_booking_missing_body()}</p>
      <Link
        className={buttonVariants({ className: "h-11", variant: "secondary" })}
        search={bookingSearch(props.filter)}
        to="/admin/bookings"
      >
        {m.admin_bookings_back()}
      </Link>
    </section>
  );
}

/**
 * One booking, on its own page: who and for what, where the payment stands
 * and what Sofie can do with it (mark it paid, which issues the receipt, or
 * cancel it; a paid one's receipt to download), then everything the
 * participant entered and the emails it sent. A deleted course's booking
 * works the same.
 *
 * @internal Exported for tests.
 */
export function AdminBookingView(props: {
  actions: BookingActions;
  booking: OpenedBooking;
  /** The list she came from. */
  filter: BookingFilter;
  locale: Locale;
  onDownloadReceipts: OnDownloadReceipts;
}) {
  const booking = props.booking;
  const course = booking.course;
  const participant = booking.participant;
  const days = summaryDays(booking, props.locale);
  return (
    <section className="space-y-6" data-booking={booking.reference}>
      <Link
        className="-mt-3 inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:underline"
        search={bookingSearch(props.filter)}
        to="/admin/bookings"
      >
        {m.admin_bookings_back()}
      </Link>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-display text-4xl uppercase sm:text-5xl">{participant.name}</h1>
          <BookingStatusBadge status={booking.status} />
        </div>
        <div>
          {course.deleted ? (
            <p className="font-semibold">
              {localized(course.title, props.locale)}
              {m.admin_bookings_course_deleted()}
            </p>
          ) : (
            <Link
              className={`${TEXT_LINK} ${TALL_LINK}`}
              params={{ courseId: course.id }}
              to="/admin/courses/$courseId"
            >
              {localized(course.title, props.locale)}
            </Link>
          )}
          <p className="text-muted-foreground">
            <OneLine keep={days.split(", ")} text={days} />
          </p>
        </div>
        {course.deleted ? (
          <p className="text-sm text-muted-foreground">{m.admin_booking_course_deleted_note()}</p>
        ) : null}
      </div>

      <div className={`${CARD} space-y-4`}>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <Fact label={m.admin_bookings_amount()}>
            {booking.status === "free"
              ? m.admin_booking_free_amount({ price: priceLabel(booking.amountSek, props.locale) })
              : priceLabel(booking.amountSek, props.locale)}
          </Fact>
          {booking.letInFree === null ? null : (
            <Fact label={m.admin_bookings_free_at()}>
              <span className="whitespace-nowrap">
                {momentLabel(booking.letInFree.at, props.locale)}
              </span>
              {booking.letInFree.byName === ""
                ? null
                : m.admin_bookings_free_by({ name: booking.letInFree.byName })}
            </Fact>
          )}
          {booking.receiptNumber === null ? null : (
            <Fact label={m.admin_bookings_receipt()}>
              <span className="font-mono">{booking.receiptNumber}</span>
            </Fact>
          )}
          {booking.paidOn === null ? null : (
            <Fact label={m.admin_bookings_paid_at()}>
              <span className="whitespace-nowrap">{dayLabel(booking.paidOn, props.locale)}</span>
              {booking.paymentMethod === null
                ? null
                : m.admin_bookings_paid_by({ method: paymentMethodLabel(booking.paymentMethod) })}
            </Fact>
          )}
        </dl>
        {booking.status === "booked" ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="flex-1">
              <MarkPaidForm actions={props.actions} booking={booking} />
            </div>
            <CancelBookingButton actions={props.actions} booking={booking} />
          </div>
        ) : null}
        {booking.status === "free" ? (
          <p className="text-sm text-muted-foreground">{m.admin_booking_free_no_cancel()}</p>
        ) : null}
        {booking.status === "paid" ? (
          <>
            <DownloadReceiptButton bookingId={booking.id} onDownload={props.onDownloadReceipts} />
            <p className="text-sm text-muted-foreground">{m.admin_booking_paid_no_cancel()}</p>
          </>
        ) : null}
      </div>

      <div className={`${CARD} space-y-4`}>
        {booking.details.health === "" ? null : (
          <dl>
            <Fact label={m.admin_bookings_health()}>
              <span className="whitespace-pre-line">{booking.details.health}</span>
            </Fact>
          </dl>
        )}
        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {booking.details.babyAge === null ? null : (
            <Fact label={m.admin_bookings_baby_age()}>{booking.details.babyAge}</Fact>
          )}
          <Fact label={m.admin_bookings_email()}>
            <a className={FACT_LINK} href={`mailto:${participant.email}`}>
              {participant.email}
            </a>
          </Fact>
          {participant.phone === null ? null : (
            <Fact label={m.admin_bookings_phone()}>
              <a className={FACT_LINK} href={`tel:${participant.phone}`}>
                {formatPhone(participant.phone)}
              </a>
            </Fact>
          )}
          <Fact label={m.admin_bookings_instagram()}>
            {booking.details.instagramHandle === null ? (
              m.admin_bookings_none()
            ) : (
              <a
                className={FACT_LINK}
                href={`https://www.instagram.com/${booking.details.instagramHandle}/`}
                rel="noreferrer"
                target="_blank"
              >
                {m.instagram_handle_label({ handle: booking.details.instagramHandle })}
              </a>
            )}
          </Fact>
          <Fact label={m.admin_bookings_created_at()}>
            <span className="whitespace-nowrap">
              {momentLabel(booking.createdAt, props.locale)}
            </span>
          </Fact>
          <Fact label={m.admin_bookings_reference()}>
            <span className="font-mono">{booking.reference}</span>{" "}
            {/* Its machines' steps and diagrams (Avancerat → Aktivitet). */}
            <Link
              className={`${TEXT_LINK} ${TALL_LINK} px-2`}
              data-booking-history=""
              search={{ reference: booking.reference }}
              to="/admin/advanced/activity"
            >
              {m.admin_booking_history()}
            </Link>
          </Fact>
          <Fact label={m.admin_bookings_emails()}>
            <BookingEmails emails={booking.emails} locale={props.locale} />
          </Fact>
        </dl>
      </div>
    </section>
  );
}
