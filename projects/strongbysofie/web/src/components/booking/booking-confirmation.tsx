import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { Link } from "@tanstack/react-router";

import { MapsLink, NoirIcon } from "@/components/designs/noir/noir-ui";
import {
  courseStartDate,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
} from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * What a participant sees once their booking is made, from what
 * `bookings.start` answered: the reference, what they booked and what it
 * costs, that the invoice comes by email from Sofie, and what happens next.
 * It shows nothing they typed for the invoice.
 *
 * @internal Exported for tests.
 */
export function BookingConfirmationView(props: {
  confirmation: BookingConfirmation;
  locale: Locale;
}) {
  const booking = props.confirmation;
  const course = booking.course;
  return (
    <section aria-labelledby="booking-done-title" data-booking-confirmation="">
      <h1 className="noir-head text-[clamp(2.4rem,10vw,3.5rem)]" id="booking-done-title">
        {m.book_done_title()}
      </h1>
      <p className="mt-4">{m.book_done_body({ name: booking.participant.name })}</p>

      <dl className="noir-course noir-course__facts noir-book__receipt mt-8">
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
        <dt>{m.book_done_amount()}</dt>
        <dd className="font-semibold tabular-nums">
          {priceLabel(booking.amountSek, props.locale)}
        </dd>
      </dl>

      <h2 className="noir-head mt-10 text-[1.75rem]">{m.book_done_next()}</h2>
      <ul className="mt-3 grid gap-3">
        <li>{m.book_done_email({ email: booking.participant.email })}</li>
        <li>{m.book_done_invoice()}</li>
        <li>{m.book_done_group_chat()}</li>
        {course.kind === "tjejtraning" ? <li>{m.book_no_babies()}</li> : null}
        <li>{m.book_done_questions({ email: CONTACT_EMAIL })}</li>
      </ul>

      <Link className="noir-button mt-8" to="/">
        {m.book_done_home()}
        <NoirIcon className="size-4" name="arrow" />
      </Link>
    </section>
  );
}
