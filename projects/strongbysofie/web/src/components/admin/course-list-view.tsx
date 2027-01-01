import { hasEnded } from "@strongbysofie/backend/src/courseRules";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";

import { CourseWhen } from "@/components/admin/course-when";
import { SessionDay } from "@/components/one-line";
import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { CourseGroupBadge } from "@/components/admin/course-status-badge";
import { DraftActions, PastDraftNote } from "@/components/admin/draft-actions";
import type { DeleteCourse } from "@/components/admin/draft-actions";
import { PublishDraftsButton } from "@/components/admin/publish-course";
import type { PublishCourses } from "@/components/admin/publish-course";
import {
  COURSE_FILTERS,
  NO_BOOKINGS,
  courseFilterLabel,
  courseGroupHeading,
  daySpotsLabel,
  draftsOf,
  filterShows,
  groupedCourses,
  isQuietGroup,
} from "@/lib/admin-courses";
import type {
  AdminCourseSummary,
  CourseBookingCount,
  CourseFilter,
  CourseGroup,
} from "@/lib/admin-courses";
import { courseKindLabel, localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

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

/** "Alla · Kommande · Utkast · Avslutade", as links in the address. */
function FilterLinks(props: { filter: CourseFilter }) {
  return (
    <nav aria-label={m.admin_courses_filter_label()} className="flex flex-wrap gap-2">
      {COURSE_FILTERS.map((filter) => (
        <Link
          aria-current={filter === props.filter ? "page" : undefined}
          className={buttonVariants({
            className: "h-11",
            variant: filter === props.filter ? "default" : "outline",
          })}
          key={filter}
          search={{ show: filter === "all" ? undefined : filter }}
          to="/admin/courses"
        >
          {courseFilterLabel(filter)}
        </Link>
      ))}
    </nav>
  );
}

/** What a course row needs besides the course. */
type CourseRowContext = {
  readonly count: CourseBookingCount;
  readonly group: CourseGroup;
  readonly locale: Locale;
  readonly onDelete: DeleteCourse;
  readonly onPublish: PublishCourses;
  /** `YYYY-MM-DD`, in Stockholm. */
  readonly today: string;
};

/**
 * One course: its name, kind and when (a single class by its date, a round
 * by its start and weeks), each class day with its time and places left,
 * its bookings (booked and paid), and what can be done with it. A draft
 * can be published or deleted from here (`DraftActions`); a full or past
 * course is greyed out.
 */
function CourseRow(props: { context: CourseRowContext; course: AdminCourseSummary }) {
  const course = props.course;
  const context = props.context;
  const quiet = isQuietGroup(context.group);
  return (
    <li
      className={cn(
        "space-y-3 p-4",
        context.group === "draft" && "bg-primary/10",
        quiet &&
          "bg-muted/30 opacity-70 transition-opacity focus-within:opacity-100 hover:opacity-100",
      )}
      data-course={course.slug}
      data-group={context.group}
      data-quiet={quiet ? "" : undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Link
          className="min-w-0 hover:underline"
          params={{ courseId: course._id }}
          to="/admin/courses/$courseId"
        >
          <span className="block font-semibold">{localized(course.title, context.locale)}</span>
          <span className="block text-sm text-muted-foreground">
            {courseKindLabel(course.kind)}
            {" · "}
            <CourseWhen course={course} locale={context.locale} />
          </span>
        </Link>
        <CourseGroupBadge group={context.group} />
      </div>
      <ul className="space-y-1 text-sm">
        {course.sessions.map((session) => (
          <li className="flex flex-wrap justify-between gap-x-4" key={session.id}>
            <SessionDay course={course} locale={context.locale} session={session} />
            <span className="text-muted-foreground">
              {daySpotsLabel(course, { id: session.id, spots: context.count.sessions })}
            </span>
          </li>
        ))}
      </ul>
      {context.group === "draft" ? <PastDraftNote context={context} course={course} /> : null}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        {context.group === "draft" ? <DraftActions context={context} course={course} /> : null}
        <Link
          className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
          search={{ course: course._id }}
          to="/admin/bookings"
        >
          {m.admin_course_booking_counts({
            // Every place taken: unpaid, paid and let in for free.
            booked: context.count.booked + context.count.paid + context.count.free,
            paid: context.count.paid,
          })}
        </Link>
        <Link
          className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
          search={{ copy: course._id }}
          to="/admin/courses/new"
        >
          {m.admin_course_copy()}
        </Link>
      </div>
    </li>
  );
}

/**
 * Every live course, in the order that explains itself: drafts to review
 * first (soonest first, highlighted, each with "Publicera" and several at
 * once, or what to do with one whose date has passed), then what is open,
 * then what is full, then what is over (most recent first). Full and past
 * courses are greyed out with the reason as their badge. A filter in the
 * address narrows it to one part. Before there is a course, it says what a
 * course is and offers the first one.
 *
 * @internal Exported for tests.
 */
export function AdminCourseListView(props: {
  /** By course id; a course missing here has no bookings. */
  counts: ReadonlyMap<string, CourseBookingCount>;
  courses: ReadonlyArray<AdminCourseSummary>;
  filter: CourseFilter;
  locale: Locale;
  onDelete: DeleteCourse;
  onPublish: PublishCourses;
  /** `YYYY-MM-DD`, in Stockholm: what has ended is past. */
  today: string;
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
  const spots = new Map(
    [...props.counts].map(([courseId, count]) => [courseId, count.sessions] as const),
  );
  const groups = groupedCourses(props.courses, { spots, today: props.today }).filter((entry) =>
    filterShows(props.filter, entry.group),
  );
  // A draft whose date has passed can't be published.
  const publishable = draftsOf(props.courses).filter(
    (course) => !hasEnded({ course, today: props.today }),
  );
  return (
    <section className="space-y-6">
      <PageHeader
        actions={<NewCourseLinks />}
        intro={m.admin_courses_intro()}
        title={m.admin_courses_title()}
      />
      <FilterLinks filter={props.filter} />
      {groups.length === 0 ? (
        <p className="text-muted-foreground" data-no-courses="">
          {m.admin_courses_filter_none()}
        </p>
      ) : null}
      {groups.map((entry) => (
        <section className="space-y-3" data-course-group={entry.group} key={entry.group}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl uppercase">
              {m.admin_course_group_heading({
                count: entry.courses.length,
                heading: courseGroupHeading(entry.group),
              })}
            </h2>
            {entry.group === "draft" && publishable.length > 1 ? (
              <PublishDraftsButton
                drafts={publishable}
                locale={props.locale}
                onPublish={props.onPublish}
              />
            ) : null}
          </div>
          <ul
            className={cn(
              "divide-y rounded-lg border",
              entry.group === "draft"
                ? "divide-primary/30 border-primary/60"
                : "divide-border border-border",
            )}
          >
            {entry.courses.map((course) => (
              <CourseRow
                context={{
                  count: props.counts.get(course._id) ?? NO_BOOKINGS,
                  group: entry.group,
                  locale: props.locale,
                  onDelete: props.onDelete,
                  onPublish: props.onPublish,
                  today: props.today,
                }}
                course={course}
                key={course._id}
              />
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
