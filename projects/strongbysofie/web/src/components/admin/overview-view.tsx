import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { BookingRow } from "@/components/admin/booking-row";
import type { BookingSummary } from "@/lib/admin-bookings";
import { localized, sessionDayLabel } from "@/lib/course-format";
import { spotsLabel } from "@/lib/course-spots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** As many of the latest bookings as the overview shows before linking to them all. */
const RECENT_BOOKINGS = 5;

const CARD = "rounded-lg border border-border p-4 sm:p-5";

/** What needs Sofie: seller details to fill in, and bookings waiting to be marked paid. */
function NeedsAttention(props: { hasSeller: boolean; unpaid: number }) {
  if (props.hasSeller && props.unpaid === 0) {
    return <p className="text-muted-foreground">{m.admin_overview_all_good()}</p>;
  }
  return (
    <ul className="space-y-3">
      {props.hasSeller ? null : (
        <li className={`${CARD} border-primary/60 bg-primary/10`} data-attention="seller">
          <p className="font-semibold">{m.admin_overview_seller_missing()}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {m.admin_overview_seller_missing_body()}
          </p>
          <Link
            className={`${TEXT_LINK} mt-2 inline-flex min-h-11 items-center`}
            to="/admin/settings"
          >
            {m.admin_overview_seller_link()}
          </Link>
        </li>
      )}
      {props.unpaid === 0 ? null : (
        <li className={`${CARD} border-primary/60 bg-primary/10`} data-attention="unpaid">
          <p className="font-semibold">{m.admin_overview_unpaid({ count: props.unpaid })}</p>
          <p className="mt-1 text-sm text-muted-foreground">{m.admin_overview_unpaid_body()}</p>
          <Link
            className={`${TEXT_LINK} mt-2 inline-flex min-h-11 items-center`}
            search={{ status: "booked" }}
            to="/admin/bookings"
          >
            {m.admin_overview_unpaid_link()}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** An open course: its days with the places left on each, and the way to its bookings. */
function OpenCourse(props: { course: PublicCourse; locale: Locale }) {
  const course = props.course;
  return (
    <li className={CARD} data-open-course={course.slug}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{localized(course.title, props.locale)}</h3>
        <span className="flex flex-wrap gap-x-4 text-sm">
          <Link
            className={TEXT_LINK}
            params={{ courseId: course.id }}
            to="/admin/courses/$courseId/bookings"
          >
            {m.admin_bookings_link()}
          </Link>
          <Link
            className={TEXT_LINK}
            params={{ courseId: course.id }}
            to="/admin/courses/$courseId"
          >
            {m.admin_course_edit_link()}
          </Link>
        </span>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {course.sessions.map((session) => (
          <li className="flex flex-wrap justify-between gap-x-4" key={session.id}>
            <span>{sessionDayLabel(course, { locale: props.locale, session })}</span>
            <span className="text-muted-foreground">
              {spotsLabel({ session, spotsPerSession: course.spotsPerSession }) ??
                m.admin_overview_no_limit()}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * The admin's start page: what needs Sofie (bookings to mark paid, seller
 * details to fill in), what is open for booking with the places left on
 * each day, and the latest bookings. Before there is anything, each part
 * says what it is for and what to do next.
 *
 * @internal Exported for tests.
 */
export function OverviewView(props: {
  /** Every booking, newest first. */
  bookings: ReadonlyArray<BookingSummary>;
  /** How many courses there are in all, drafts included. */
  courseCount: number;
  /** Whether the seller details receipts need are saved. */
  hasSeller: boolean;
  locale: Locale;
  /** The courses the site shows as open. */
  openCourses: ReadonlyArray<PublicCourse>;
}) {
  const unpaid = props.bookings.filter((booking) => booking.status === "booked").length;
  return (
    <section className="space-y-10">
      <PageHeader
        actions={null}
        intro={m.admin_overview_intro()}
        title={m.admin_overview_title()}
      />

      <div className="space-y-4">
        <h2 className="font-display text-2xl uppercase">{m.admin_overview_attention()}</h2>
        <NeedsAttention hasSeller={props.hasSeller} unpaid={unpaid} />
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-2xl uppercase">{m.admin_overview_open()}</h2>
        {props.courseCount === 0 ? (
          <EmptyState body={m.admin_courses_empty_body()} title={m.admin_courses_empty()}>
            <Link className={buttonVariants({ className: "h-11" })} to="/admin/courses/new">
              {m.admin_courses_create_first()}
            </Link>
          </EmptyState>
        ) : null}
        {props.courseCount > 0 && props.openCourses.length === 0 ? (
          <EmptyState body={m.admin_overview_none_open_body()} title={m.admin_overview_none_open()}>
            <Link
              className={buttonVariants({ className: "h-11", variant: "secondary" })}
              to="/admin/courses"
            >
              {m.admin_overview_to_courses()}
            </Link>
          </EmptyState>
        ) : null}
        {props.openCourses.length > 0 ? (
          <ul className="space-y-3">
            {props.openCourses.map((course) => (
              <OpenCourse course={course} key={course.id} locale={props.locale} />
            ))}
          </ul>
        ) : null}
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-2xl uppercase">{m.admin_overview_recent()}</h2>
        {props.bookings.length === 0 ? (
          <EmptyState body={m.admin_bookings_empty_body()} title={m.admin_bookings_empty()}>
            <Link className={TEXT_LINK} to="/admin/courses">
              {m.admin_bookings_empty_courses()}
            </Link>
            <Link className={TEXT_LINK} to="/">
              {m.admin_bookings_empty_site()}
            </Link>
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {props.bookings.slice(0, RECENT_BOOKINGS).map((booking) => (
                <BookingRow booking={booking} key={booking.id} locale={props.locale} />
              ))}
            </ul>
            <Link className={`${TEXT_LINK} inline-flex min-h-11 items-center`} to="/admin/bookings">
              {m.admin_overview_all_bookings({ count: props.bookings.length })}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
