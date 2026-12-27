import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { SessionDay } from "@/components/one-line";
import { BOOKING_STATUSES } from "@/lib/admin-bookings";
import type { AdminBooking } from "@/lib/admin-bookings";
import { daySpotsLabel } from "@/lib/admin-courses";
import type { AdminCourseSummary, DaySpots } from "@/lib/admin-courses";
import { capitalized, sessionDayName } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** As many participants as the list shows open; more start folded, so the course form isn't far below. */
const PARTICIPANTS_SHOWN_OPEN = 6;

const statusLinks = {
  booked: m.admin_course_bookings_booked,
  cancelled: m.admin_course_bookings_cancelled,
  free: m.admin_course_bookings_free,
  paid: m.admin_course_bookings_paid,
} as const satisfies Record<BookingStatus, (inputs: { count: number }) => string>;

type SummaryCourse = Pick<
  AdminCourseSummary,
  "_id" | "sessions" | "spotsPerSession" | "startDate" | "weeks"
>;

/** Who is coming, by name, with what Sofie reads before a class: health, injuries, the baby's age. */
function Participants(props: {
  course: SummaryCourse;
  locale: Locale;
  participants: ReadonlyArray<AdminBooking>;
}) {
  const course = props.course;
  const notes = props.participants.filter((booking) => booking.details.health !== "").length;
  return (
    <details
      className="group rounded-lg border border-border"
      data-participants=""
      open={props.participants.length <= PARTICIPANTS_SHOWN_OPEN}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-4">
        <span>
          <span className="block font-semibold">
            {m.admin_course_participants({ count: props.participants.length })}
          </span>
          {notes === 0 ? null : (
            <span className="block text-sm text-muted-foreground">
              {m.admin_course_participants_notes({ count: notes })}
            </span>
          )}
        </span>
        <span className="text-sm font-semibold text-primary group-open:hidden">
          {m.admin_course_participants_show()}
        </span>
      </summary>
      <ul className="divide-y divide-border border-t border-border">
        {props.participants.map((booking) => {
          const days = course.sessions
            .filter((session) => booking.sessionIds.includes(session.id))
            .map((session) => sessionDayName(course, { locale: props.locale, session }))
            .join(", ");
          const facts = [
            // With one class day, everyone comes on it.
            ...(course.sessions.length > 1 && days !== "" ? [capitalized(days)] : []),
            ...(booking.details.babyAge === null
              ? []
              : [m.admin_course_participant_baby({ age: booking.details.babyAge })]),
          ].join(" · ");
          return (
            <li className="px-4 py-3 text-sm" data-participant={booking.reference} key={booking.id}>
              <Link
                className={`${TEXT_LINK} -my-2 inline-flex min-h-11 items-center text-base`}
                params={{ reference: booking.reference }}
                search={{ course: course._id }}
                to="/admin/bookings/$reference"
              >
                {booking.participant.name}
              </Link>
              {facts === "" ? null : <p className="text-muted-foreground">{facts}</p>}
              {booking.details.health === "" ? null : (
                <p className="mt-1 whitespace-pre-line">{booking.details.health}</p>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/**
 * A course's bookings in short, above its form: how many are booked and the
 * places left on each day, the counts as links to those bookings in the list
 * at `/admin/bookings`, and who is coming.
 *
 * @internal Exported for tests.
 */
export function CourseSummary(props: {
  /** Every booking of the course, any status (`bookings.listForCourse`). */
  bookings: ReadonlyArray<AdminBooking>;
  course: SummaryCourse;
  locale: Locale;
  /** The places left on each day (`bookings.counts`). */
  spots: ReadonlyArray<DaySpots>;
}) {
  const course = props.course;
  const coming = props.bookings.filter((booking) => booking.status !== "cancelled");
  const linkClass = buttonVariants({ className: "h-11", variant: "secondary" });
  return (
    <section className="space-y-4" data-course-summary="">
      <h2 className="font-display text-2xl uppercase">{m.admin_bookings_title()}</h2>
      <ul className="space-y-1">
        {course.sessions.map((session) => (
          <li
            className="flex flex-wrap justify-between gap-x-4"
            data-day={session.id}
            key={session.id}
          >
            <SessionDay course={course} locale={props.locale} session={session} />
            <span className="text-muted-foreground">
              {m.admin_course_day_booked({
                count: coming.filter((booking) => booking.sessionIds.includes(session.id)).length,
                spots: daySpotsLabel(course, { id: session.id, spots: props.spots }),
              })}
            </span>
          </li>
        ))}
      </ul>
      {props.bookings.length === 0 ? (
        <p className="text-muted-foreground">{m.admin_bookings_course_empty_body()}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Link className={linkClass} search={{ course: course._id }} to="/admin/bookings">
            {m.admin_course_bookings_all({ count: props.bookings.length })}
          </Link>
          {BOOKING_STATUSES.map((status) => {
            const count = props.bookings.filter((booking) => booking.status === status).length;
            return count === 0 ? null : (
              <Link
                className={linkClass}
                key={status}
                search={{ course: course._id, status }}
                to="/admin/bookings"
              >
                {statusLinks[status]({ count })}
              </Link>
            );
          })}
        </div>
      )}
      {coming.length === 0 ? null : (
        <Participants
          course={course}
          locale={props.locale}
          participants={coming.toSorted((a, b) =>
            a.participant.name.localeCompare(b.participant.name, "sv"),
          )}
        />
      )}
    </section>
  );
}
