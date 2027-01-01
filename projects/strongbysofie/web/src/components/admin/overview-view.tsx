import { hasEnded } from "@strongbysofie/backend/src/courseRules";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";

import { CourseWhen } from "@/components/admin/course-when";
import { SessionDay } from "@/components/one-line";
import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { BookingRow } from "@/components/admin/booking-row";
import { DraftActions, PastDraftNote } from "@/components/admin/draft-actions";
import type { DeleteCourse, DraftContext } from "@/components/admin/draft-actions";
import { PublishDraftsButton } from "@/components/admin/publish-course";
import type { PublishCourses } from "@/components/admin/publish-course";
import { emailStatusLabel, momentLabel, sentEmailLabel } from "@/lib/admin-bookings";
import type { BookingSummary, EmailProblem } from "@/lib/admin-bookings";
import { NO_BOOKINGS } from "@/lib/admin-courses";
import type { AdminCourseSummary, CourseBookingCount } from "@/lib/admin-courses";
import { localized } from "@/lib/course-format";
import { spotsLabel } from "@/lib/course-spots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** As many of the latest bookings as the overview shows before linking to them all. */
const RECENT_BOOKINGS = 5;

const CARD = "rounded-lg border border-border p-4 sm:p-5";

/** As many drafts as the to-do shows open; more start folded, so they don't hide the rest. */
const DRAFTS_SHOWN_OPEN = 3;

/** The drafts waiting for Sofie, and how to publish or delete them. */
type DraftsTodo = {
  /** By course id; a course missing here has no bookings. */
  readonly counts: ReadonlyMap<string, CourseBookingCount>;
  readonly drafts: ReadonlyArray<AdminCourseSummary>;
  readonly locale: Locale;
  readonly onDelete: DeleteCourse;
  readonly onPublish: PublishCourses;
  /** `YYYY-MM-DD`, in Stockholm. */
  readonly today: string;
};

/**
 * "Utkast att gå igenom": every draft in one to-do, a compact line each
 * (name, when, open it, publish or delete it), folded when there are many,
 * with "Publicera flera" for several at once. One whose date has passed
 * says so, with a way to copy it instead of publishing it.
 */
function DraftsAttention(props: { todo: DraftsTodo }) {
  const drafts = props.todo.drafts;
  const publishable = drafts.filter((course) => !hasEnded({ course, today: props.todo.today }));
  return (
    <li className={`${CARD} border-primary/60 bg-primary/10`} data-attention="drafts">
      <details className="group" open={drafts.length <= DRAFTS_SHOWN_OPEN}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
          <span className="font-semibold">{m.admin_overview_drafts({ count: drafts.length })}</span>
          <span className="text-sm font-semibold text-primary group-open:hidden">
            {m.admin_overview_drafts_show()}
          </span>
        </summary>
        <p className="mt-1 text-sm text-muted-foreground">
          {publishable.length === 0
            ? m.admin_overview_drafts_past_body()
            : m.admin_overview_drafts_body()}
        </p>
        <ul className="mt-3 divide-y divide-primary/30 rounded-md border border-primary/40 bg-background/60">
          {drafts.map((draft) => {
            const context: DraftContext = {
              count: props.todo.counts.get(draft._id) ?? NO_BOOKINGS,
              locale: props.todo.locale,
              onDelete: props.todo.onDelete,
              onPublish: props.todo.onPublish,
              today: props.todo.today,
            };
            return (
              <li
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3"
                data-draft={draft.slug}
                key={draft._id}
              >
                <span className="min-w-0">
                  <span className="block font-semibold">
                    {localized(draft.title, props.todo.locale)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    <CourseWhen course={draft} locale={props.todo.locale} />
                  </span>
                  <PastDraftNote context={context} course={draft} />
                </span>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Link
                    className={`${TEXT_LINK} inline-flex min-h-11 items-center text-sm`}
                    params={{ courseId: draft._id }}
                    to="/admin/courses/$courseId"
                  >
                    {m.admin_overview_draft_open()}
                  </Link>
                  {publishable.includes(draft) ? null : (
                    <Link
                      className={`${TEXT_LINK} inline-flex min-h-11 items-center text-sm`}
                      search={{ copy: draft._id }}
                      to="/admin/courses/new"
                    >
                      {m.admin_course_copy()}
                    </Link>
                  )}
                  <DraftActions context={context} course={draft} />
                </span>
              </li>
            );
          })}
        </ul>
        {publishable.length > 1 ? (
          <div className="mt-3">
            <PublishDraftsButton
              drafts={publishable}
              locale={props.todo.locale}
              onPublish={props.todo.onPublish}
            />
          </div>
        ) : null}
      </details>
    </li>
  );
}

/** The bookings' emails that didn't arrive, and what Sofie does about them. */
type EmailProblemsTodo = {
  readonly locale: Locale;
  readonly onDismiss: (id: EmailProblem["id"]) => Promise<void>;
  /** Tries an email that was never sent again (`bookings.retryEmail`). */
  readonly onRetry: (id: EmailProblem["id"]) => Promise<void>;
  readonly problems: ReadonlyArray<EmailProblem>;
};

/**
 * "Mejl som inte kom fram": each booking email that bounced, was marked as
 * spam or couldn't be sent, with Resend's reason, a link to the booking's
 * page and "Markera som klart" once Sofie has reached the person another
 * way.
 */
function EmailProblemsAttention(props: { todo: EmailProblemsTodo }) {
  return (
    <li className={`${CARD} border-destructive/60 bg-destructive/10`} data-attention="emails">
      <p className="font-semibold">
        {m.admin_overview_email_problems({ count: props.todo.problems.length })}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{m.admin_overview_email_problems_body()}</p>
      <ul className="mt-3 divide-y divide-destructive/30 rounded-md border border-destructive/40 bg-background/60">
        {props.todo.problems.map((problem) => (
          <li
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3"
            data-email-problem={problem.reference}
            key={problem.id}
          >
            <span className="min-w-0 text-sm">
              <span className="block font-semibold">
                {m.admin_overview_email_problem_line({
                  email: sentEmailLabel(problem),
                  name: problem.participantName,
                  status: emailStatusLabel(problem),
                })}
              </span>
              <span className="block whitespace-nowrap text-muted-foreground">
                {momentLabel(problem.statusAt, props.todo.locale)}
              </span>
              {problem.problem === null ? null : (
                <span className="block text-xs text-muted-foreground">{problem.problem}</span>
              )}
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link
                className={`${TEXT_LINK} inline-flex min-h-11 items-center text-sm`}
                params={{ reference: problem.reference }}
                to="/admin/bookings/$reference"
              >
                {m.admin_overview_email_problem_open()}
              </Link>
              {problem.retryable ? (
                // Never sent for a reason of ours (our key or domain, a bug, Resend down): once fixed.
                <Button
                  className="h-11"
                  data-email-problem-retry=""
                  onClick={() => {
                    void props.todo.onRetry(problem.id);
                  }}
                  type="button"
                >
                  {m.admin_email_problem_retry()}
                </Button>
              ) : null}
              <Button
                className="h-11"
                onClick={() => {
                  void props.todo.onDismiss(problem.id);
                }}
                type="button"
                variant="secondary"
              >
                {m.admin_overview_email_problem_dismiss()}
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * What needs Sofie: emails that didn't arrive, drafts to go through, seller
 * details to fill in, bookings waiting to be marked paid, and her calendar
 * address while no calendar app has fetched it.
 */
function NeedsAttention(props: {
  calendarFetched: boolean;
  drafts: DraftsTodo;
  emails: EmailProblemsTodo;
  hasSeller: boolean;
  unpaid: number;
}) {
  if (
    props.calendarFetched &&
    props.hasSeller &&
    props.unpaid === 0 &&
    props.drafts.drafts.length === 0 &&
    props.emails.problems.length === 0
  ) {
    return <p className="text-muted-foreground">{m.admin_overview_all_good()}</p>;
  }
  return (
    <ul className="space-y-3">
      {props.emails.problems.length === 0 ? null : <EmailProblemsAttention todo={props.emails} />}
      {props.drafts.drafts.length === 0 ? null : <DraftsAttention todo={props.drafts} />}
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
      {props.calendarFetched ? null : (
        <li className={`${CARD} border-primary/60 bg-primary/10`} data-attention="calendar">
          <p className="font-semibold">{m.admin_overview_calendar()}</p>
          <p className="mt-1 text-sm text-muted-foreground">{m.admin_overview_calendar_body()}</p>
          <Link
            className={`${TEXT_LINK} mt-2 inline-flex min-h-11 items-center`}
            hash="calendar"
            to="/admin/settings"
          >
            {m.admin_overview_calendar_link()}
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

/** An open course: its days with the places left on each, and the ways to its bookings and to the course. */
function OpenCourse(props: { course: PublicCourse; locale: Locale }) {
  const course = props.course;
  return (
    <li className={CARD} data-open-course={course.slug}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{localized(course.title, props.locale)}</h3>
        <span className="flex flex-wrap gap-x-4 text-sm">
          <Link
            className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
            search={{ course: course.id }}
            to="/admin/bookings"
          >
            {m.admin_bookings_link()}
          </Link>
          <Link
            className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
            params={{ courseId: course.id }}
            to="/admin/courses/$courseId"
          >
            {m.admin_bookings_to_course()}
          </Link>
        </span>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {course.sessions.map((session) => (
          <li className="flex flex-wrap justify-between gap-x-4" key={session.id}>
            <SessionDay course={course} locale={props.locale} session={session} />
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
 * The admin's start page: what needs Sofie (emails that didn't arrive, drafts to go through,
 * bookings to mark paid, seller details to fill in), what is open for booking with the places left on
 * each day, and the latest bookings. Before there is anything, each part
 * says what it is for and what to do next.
 *
 * @internal Exported for tests.
 */
export function OverviewView(props: {
  /** Every booking, newest first. */
  bookings: ReadonlyArray<BookingSummary>;
  /**
   * Whether a calendar app has fetched the signed-in admin's own current
   * calendar address (`calendarFeed.getToken`'s `visitedAt`); `false`
   * while they have none.
   */
  calendarFetched: boolean;
  /** By course id (`bookings.counts`); a course missing here has no bookings. */
  counts: ReadonlyMap<string, CourseBookingCount>;
  /** How many courses there are in all, drafts included. */
  courseCount: number;
  /** The drafts, in the admin's order (soonest first). */
  drafts: ReadonlyArray<AdminCourseSummary>;
  /** The bookings' emails that didn't arrive and aren't handled yet, newest first. */
  emailProblems: ReadonlyArray<EmailProblem>;
  /** Whether the seller details receipts need are saved. */
  hasSeller: boolean;
  locale: Locale;
  /** Deletes a draft (`courses.remove`). */
  onDeleteCourse: DeleteCourse;
  /** Marks an email problem handled (`bookings.dismissEmailProblem`). */
  onDismissEmailProblem: (id: EmailProblem["id"]) => Promise<void>;
  onPublish: PublishCourses;
  /** Tries an email that was never sent again (`bookings.retryEmail`). */
  onRetryEmail: (id: EmailProblem["id"]) => Promise<void>;
  /** The courses the site shows as open. */
  openCourses: ReadonlyArray<PublicCourse>;
  /** `YYYY-MM-DD`, in Stockholm: a draft that has ended can't be published. */
  today: string;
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
        <NeedsAttention
          calendarFetched={props.calendarFetched}
          drafts={{
            counts: props.counts,
            drafts: props.drafts,
            locale: props.locale,
            onDelete: props.onDeleteCourse,
            onPublish: props.onPublish,
            today: props.today,
          }}
          emails={{
            locale: props.locale,
            onDismiss: props.onDismissEmailProblem,
            onRetry: props.onRetryEmail,
            problems: props.emailProblems,
          }}
          hasSeller={props.hasSeller}
          unpaid={unpaid}
        />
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
                <BookingRow
                  booking={booking}
                  filter={null}
                  key={booking.id}
                  locale={props.locale}
                />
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
