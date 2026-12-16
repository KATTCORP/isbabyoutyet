import type { CourseFields } from "@strongbysofie/backend/src/courseRules";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { CourseStatusBadge } from "@/components/admin/course-status-badge";
import { dayLabel } from "@/lib/admin-bookings";
import { courseKindLabel, isSingleClass, localized, sessionDayLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A course as the admin list shows it. */
export type AdminCourseSummary = Pick<
  CourseFields,
  "kind" | "sessions" | "slug" | "startDate" | "status" | "title" | "weeks"
> & { readonly _id: string };

/** How many unpaid and paid bookings a course has (`bookings.counts`). */
export type CourseBookingCount = { readonly booked: number; readonly paid: number };

const NO_BOOKINGS: CourseBookingCount = { booked: 0, paid: 0 };

/** "Mammaträning · start 19 januari 2027 · 6 veckor", or a single class by its date. */
function courseMeta(course: AdminCourseSummary, locale: Locale) {
  const kind = courseKindLabel(course.kind);
  if (isSingleClass(course)) {
    return [
      kind,
      ...course.sessions.map((session) => sessionDayLabel(course, { locale, session })),
    ].join(" · ");
  }
  return m.admin_course_list_meta({
    kind,
    startDate: dayLabel(course.startDate, locale),
    weeks: course.weeks,
  });
}

function NewCourseLinks() {
  return (
    <>
      <Link className={buttonVariants({ className: "h-11" })} to="/admin/courses/new">
        {m.admin_new_course()}
      </Link>
      <Link
        className={buttonVariants({ className: "h-11", variant: "secondary" })}
        search={{ single: true }}
        to="/admin/courses/new"
      >
        {m.admin_new_single_class()}
      </Link>
    </>
  );
}

/**
 * Every live course, drafts included, earliest start first: its status, how
 * many have booked and paid (a link to its bookings), its editor, and a
 * shortcut to the next round of the same thing. Before there is a course,
 * it says what a course is and offers the first one.
 *
 * @internal Exported for tests.
 */
export function AdminCourseListView(props: {
  /** By course id; a course missing here has no bookings. */
  counts: ReadonlyMap<string, CourseBookingCount>;
  courses: ReadonlyArray<AdminCourseSummary>;
  locale: Locale;
}) {
  if (props.courses.length === 0) {
    return (
      <section className="space-y-6">
        <PageHeader actions={null} intro={null} title={m.admin_courses_title()} />
        <EmptyState body={m.admin_courses_empty_body()} title={m.admin_courses_empty()}>
          <Link className={buttonVariants({ className: "h-11" })} to="/admin/courses/new">
            {m.admin_courses_create_first()}
          </Link>
          <Link
            className={buttonVariants({ className: "h-11", variant: "secondary" })}
            search={{ single: true }}
            to="/admin/courses/new"
          >
            {m.admin_new_single_class()}
          </Link>
        </EmptyState>
      </section>
    );
  }
  return (
    <section className="space-y-6">
      <PageHeader
        actions={<NewCourseLinks />}
        intro={m.admin_courses_intro()}
        title={m.admin_courses_title()}
      />
      <ul className="divide-y divide-border rounded-lg border border-border">
        {props.courses.map((course) => {
          const count = props.counts.get(course._id) ?? NO_BOOKINGS;
          return (
            <li className="space-y-2 p-4" data-course={course.slug} key={course._id}>
              <Link
                className="flex flex-wrap items-center justify-between gap-3 hover:underline"
                params={{ courseId: course._id }}
                to="/admin/courses/$courseId"
              >
                <span>
                  <span className="block font-semibold">
                    {localized(course.title, props.locale)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {courseMeta(course, props.locale)}
                  </span>
                </span>
                <CourseStatusBadge status={course.status} />
              </Link>
              <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <Link
                  className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
                  params={{ courseId: course._id }}
                  to="/admin/courses/$courseId/bookings"
                >
                  {m.admin_course_booking_counts({
                    booked: count.booked + count.paid,
                    paid: count.paid,
                  })}
                </Link>
                <Link
                  className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
                  search={{ copy: course._id }}
                  to="/admin/courses/new"
                >
                  {m.admin_course_copy()}
                </Link>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
