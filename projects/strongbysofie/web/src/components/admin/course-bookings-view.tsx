import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
import type { CourseFields } from "@strongbysofie/backend/src/courseRules";
import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";

import {
  BookingStatusBadge,
  EmptyState,
  Fact,
  PageHeader,
  TEXT_LINK,
} from "@/components/admin/admin-ui";
import { CancelBookingButton, MarkPaidForm } from "@/components/admin/booking-actions";
import type { BookingActions } from "@/components/admin/booking-actions";
import {
  BOOKING_STATUSES,
  dayLabel,
  emailStatusLabel,
  momentLabel,
  paymentMethodLabel,
  personalNumberLabel,
  sentEmailLabel,
} from "@/lib/admin-bookings";
import type { AdminBooking, BookingEmail } from "@/lib/admin-bookings";
import { isEmailProblem } from "@strongbysofie/backend/src/emailDeliveries";
import { bookingsCsv, bookingsCsvFilename } from "@/lib/bookings-csv";
import type { BookingCsvRow } from "@/lib/bookings-csv";
import { localized, priceLabel, sessionDayLabel } from "@/lib/course-format";
import type { TextFile } from "@/lib/download-file";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The course whose bookings the page lists. */
export type BookingsCourse = Pick<
  CourseFields,
  "sessions" | "slug" | "startDate" | "title" | "weeks"
> & {
  readonly _id: string;
};

type CourseAndLocale = { course: BookingsCourse; locale: Locale };

/** "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00": the days a booking picked, in the order chosen. */
function bookedDays(booking: AdminBooking, opts: CourseAndLocale) {
  return booking.sessionIds
    .flatMap((id) => opts.course.sessions.find((session) => session.id === id) ?? [])
    .map((session) => sessionDayLabel(opts.course, { locale: opts.locale, session }))
    .join(", ");
}

/** The list as a CSV file, one row per booking in the order shown. */
function csvFile(bookings: ReadonlyArray<AdminBooking>, opts: CourseAndLocale): TextFile {
  const course = localized(opts.course.title, opts.locale);
  const rows = bookings.map((booking): BookingCsvRow => ({
    amountSek: booking.amountSek,
    city: booking.participant.address.city,
    course,
    createdAt: booking.createdAt,
    days: bookedDays(booking, opts),
    email: booking.participant.contact.kind === "email" ? booking.participant.contact.email : null,
    firstName: booking.participant.firstName,
    lastName: booking.participant.lastName,
    name: booking.participant.name,
    paidOn: booking.paidOn,
    personalNumber: booking.participant.personalNumber,
    postalCode: booking.participant.address.postalCode,
    receiptNumber: booking.receiptNumber,
    reference: booking.reference,
    status: booking.status,
    street: booking.participant.address.street,
  }));
  return {
    filename: bookingsCsvFilename(opts.course.slug),
    mimeType: "text/csv;charset=utf-8",
    text: bookingsCsv(rows),
  };
}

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
            <span className="block text-xs font-normal text-muted-foreground">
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

const statusCountLabels = {
  cancelled: m.admin_bookings_count_cancelled,
  invoiced: m.admin_bookings_count_invoiced,
  paid: m.admin_bookings_count_paid,
  paying: m.admin_bookings_count_paying,
  unpaid: m.admin_bookings_count_unpaid,
} as const satisfies Record<BookingStatus, (inputs: { count: number }) => string>;

function BookingCard(props: {
  actions: BookingActions;
  booking: AdminBooking;
  course: BookingsCourse;
  locale: Locale;
}) {
  const booking = props.booking;
  const participant = booking.participant;
  const none = m.admin_bookings_none();
  return (
    <li
      className="scroll-mt-4 space-y-4 rounded-lg border border-border bg-card p-4 target:border-primary target:ring-2 target:ring-primary/40 sm:p-5"
      data-booking={booking.reference}
      id={booking.reference}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{participant.name}</h2>
        <BookingStatusBadge status={booking.status} />
      </div>
      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Fact label={m.admin_bookings_email()}>
          {participant.contact.kind === "email" ? (
            <a
              className="underline underline-offset-4"
              href={`mailto:${participant.contact.email}`}
            >
              {participant.contact.email}
            </a>
          ) : (
            m.admin_bookings_no_email()
          )}
        </Fact>
        <Fact label={m.admin_bookings_personal_number()}>
          {participant.personalNumber === null ? (
            m.admin_bookings_personal_number_unreadable()
          ) : (
            <span className="font-mono">{personalNumberLabel(participant.personalNumber)}</span>
          )}
        </Fact>
        <Fact label={m.admin_bookings_address()}>
          <span className="block">{participant.address.street}</span>
          <span className="block">
            {m.admin_bookings_postal_line({
              city: participant.address.city,
              postalCode: participant.address.postalCode,
            })}
          </span>
        </Fact>
        <Fact label={m.admin_bookings_sessions()}>
          {bookedDays(booking, { course: props.course, locale: props.locale })}
        </Fact>
        <Fact label={m.admin_bookings_amount()}>{priceLabel(booking.amountSek, props.locale)}</Fact>
        <Fact label={m.admin_bookings_reference()}>
          <span className="font-mono">{booking.reference}</span>{" "}
          {/* Its machines' steps and diagrams (Avancerat → Aktivitet). */}
          <Link
            className={TEXT_LINK}
            data-booking-history=""
            search={{ reference: booking.reference }}
            to="/admin/advanced/activity"
          >
            {m.admin_booking_history()}
          </Link>
        </Fact>
        <Fact label={m.admin_bookings_created_at()}>
          {momentLabel(booking.createdAt, props.locale)}
        </Fact>
        {booking.receiptNumber === null ? null : (
          <Fact label={m.admin_bookings_receipt()}>
            <span className="font-mono">{booking.receiptNumber}</span>
          </Fact>
        )}
        {booking.paidOn === null ? null : (
          <Fact label={m.admin_bookings_paid_at()}>
            {dayLabel(booking.paidOn, props.locale)}
            {booking.paymentMethod === null
              ? null
              : m.admin_bookings_paid_by({ method: paymentMethodLabel(booking.paymentMethod) })}
          </Fact>
        )}
        <Fact label={m.admin_bookings_instagram()}>
          {booking.details.instagramHandle === null ? (
            none
          ) : (
            <a
              className="underline underline-offset-4"
              href={`https://www.instagram.com/${booking.details.instagramHandle}/`}
              rel="noreferrer"
              target="_blank"
            >
              {m.instagram_handle_label({ handle: booking.details.instagramHandle })}
            </a>
          )}
        </Fact>
        {booking.details.babyAge === null ? null : (
          <Fact label={m.admin_bookings_baby_age()}>{booking.details.babyAge}</Fact>
        )}
        <Fact label={m.admin_bookings_emails()}>
          <BookingEmails emails={booking.emails} locale={props.locale} />
        </Fact>
      </dl>
      {booking.details.health === "" ? null : (
        <div className="text-sm">
          <p className="text-xs font-semibold tracking-[0.15em] text-accent uppercase">
            {m.admin_bookings_health()}
          </p>
          <p className="mt-1 whitespace-pre-line">{booking.details.health}</p>
        </div>
      )}
      {booking.status === "paid" || booking.status === "cancelled" ? null : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          {/* Only a legacy invoiced booking is marked paid by hand; the rest pay with Swish. */}
          {booking.status === "invoiced" ? (
            <div className="flex-1">
              <MarkPaidForm actions={props.actions} booking={booking} />
            </div>
          ) : null}
          <CancelBookingButton actions={props.actions} booking={booking} />
        </div>
      )}
      {booking.status === "paid" ? (
        <p className="text-sm text-muted-foreground">{m.admin_booking_paid_no_cancel()}</p>
      ) : null}
    </li>
  );
}

/**
 * Every booking of one course, newest first, with everything the
 * participant entered, where their payment stands, and what Sofie can do
 * with it: cancel one that isn't paid, or mark a legacy invoiced one paid
 * (which issues the receipt); the rest are paid with Swish. The list
 * downloads as a CSV file made here in the browser. Each booking has its
 * reference as its anchor, so the other admin pages link straight to it.
 *
 * @internal Exported for tests.
 */
export function CourseBookingsView(props: {
  actions: BookingActions;
  bookings: ReadonlyArray<AdminBooking>;
  course: BookingsCourse;
  locale: Locale;
  onDownload: (file: TextFile) => void;
}) {
  const title = localized(props.course.title, props.locale);
  // "3 betalda · 1 betalar nu": each status that has bookings, in the filter's order.
  const counts = BOOKING_STATUSES.flatMap((status) => {
    const count = props.bookings.filter((booking) => booking.status === status).length;
    return count === 0 ? [] : [statusCountLabels[status]({ count })];
  }).join(" · ");
  return (
    <section className="space-y-6">
      <Link
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        params={{ courseId: props.course._id }}
        to="/admin/courses/$courseId"
      >
        {m.admin_bookings_back()}
      </Link>
      <PageHeader
        actions={
          props.bookings.length === 0 ? null : (
            <Button
              className="h-11"
              onClick={() => {
                props.onDownload(
                  csvFile(props.bookings, { course: props.course, locale: props.locale }),
                );
              }}
              type="button"
              variant="secondary"
            >
              {m.admin_bookings_download_csv()}
            </Button>
          )
        }
        intro={props.bookings.length === 0 ? null : counts}
        title={m.admin_bookings_for_course({ course: title })}
      />
      {props.bookings.length === 0 ? (
        <EmptyState body={m.admin_bookings_course_empty_body()} title={m.admin_bookings_empty()}>
          <Link
            className={buttonVariants({ className: "h-11", variant: "secondary" })}
            params={{ slug: props.course.slug }}
            to="/book/$slug"
          >
            {m.admin_bookings_open_form()}
          </Link>
          <Link className={TEXT_LINK} to="/admin/courses">
            {m.admin_back_to_courses()}
          </Link>
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {props.bookings.map((booking) => (
            <BookingCard
              actions={props.actions}
              booking={booking}
              course={props.course}
              key={booking.id}
              locale={props.locale}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
