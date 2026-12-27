import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { BookingRow } from "@/components/admin/booking-row";
import { DownloadReceiptsButton } from "@/components/admin/download-receipts-button";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { BOOKING_STATUSES, bookingStatusLabel } from "@/lib/admin-bookings";
import type { BookingSummary } from "@/lib/admin-bookings";
import type { AdminCourseSummary } from "@/lib/admin-courses";
import type { BookingFilter } from "@/lib/booking-filter";
import { localized } from "@/lib/course-format";
import type { ExportScope } from "@/lib/export-filename";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** What the page needs of a course: to list it in the filter, and to name a file after it. */
type FilterCourse = Pick<AdminCourseSummary, "_id" | "slug" | "title">;

/** The select's value for "all": no course has it as its id, and no status is called it. */
const ALL = "";

const SELECT = "w-full [&_select]:h-11 [&_select]:text-base";

/** The bookings a filter lets through, in the order they came. */
function filteredBookings(bookings: ReadonlyArray<BookingSummary>, filter: BookingFilter) {
  return bookings.filter(
    (booking) =>
      (filter.course === null || booking.course.id === filter.course) &&
      (filter.status === null || booking.status === filter.status),
  );
}

/**
 * The courses to filter by: the live ones that have a booking (or that the
 * filter names: links lead here from courses nobody has booked yet) in the
 * order given, then the deleted ones, in the order their newest bookings come.
 */
function coursesOf(
  bookings: ReadonlyArray<BookingSummary>,
  opts: { chosen: string | null; courses: ReadonlyArray<FilterCourse> },
) {
  const booked = new Map(bookings.map((booking) => [booking.course.id, booking.course.title]));
  const live = opts.courses.filter(
    (course) => booked.has(course._id) || course._id === opts.chosen,
  );
  for (const course of live) {
    booked.delete(course._id);
  }
  return [
    ...live.map((course) => ({ id: course._id, title: course.title })),
    ...Array.from(booked, ([id, title]) => ({ id, title })),
  ];
}

function status(value: string) {
  return BOOKING_STATUSES.find((candidate) => candidate === value) ?? null;
}

/**
 * Every booking across the courses, newest first, to filter by course and
 * by status. Each row leads to the booking's own page;
 * "Ladda ner CSV" exports what the filter shows, and "Ladda ner kvitton" the
 * receipts of the paid ones among them.
 *
 * @internal Exported for tests.
 */
export function AllBookingsView(props: {
  bookings: ReadonlyArray<BookingSummary>;
  /** Every live course, in the admin's order (`orderedCourses`). */
  courses: ReadonlyArray<FilterCourse>;
  filter: BookingFilter;
  locale: Locale;
  /** `scope`: for the file's name. */
  onDownload: (list: { bookings: ReadonlyArray<BookingSummary>; scope: ExportScope }) => void;
  onDownloadReceipts: OnDownloadReceipts;
  onFilter: (filter: BookingFilter) => void;
}) {
  const shown = filteredBookings(props.bookings, props.filter);
  // `null` without a course filter, and for a deleted course.
  const course = props.courses.find((candidate) => candidate._id === props.filter.course) ?? null;
  const scope: ExportScope = {
    // A deleted course has no slug, but its bookings, all that are shown, still say its title.
    course:
      props.filter.course === null ? null : (course?.slug ?? shown[0]?.course.title.sv ?? null),
    status: props.filter.status,
  };
  const noneBooked =
    course !== null && !props.bookings.some((booking) => booking.course.id === course._id);
  if (props.bookings.length === 0) {
    return (
      <section className="space-y-6">
        <PageHeader actions={null} intro={null} title={m.admin_bookings_title()} />
        <EmptyState body={m.admin_bookings_empty_body()} title={m.admin_bookings_empty()}>
          <Link
            className={buttonVariants({ className: "h-11", variant: "secondary" })}
            to="/admin/courses"
          >
            {m.admin_bookings_empty_courses()}
          </Link>
          <Link className={TEXT_LINK} to="/">
            {m.admin_bookings_empty_site()}
          </Link>
        </EmptyState>
      </section>
    );
  }
  return (
    <section className="space-y-6">
      <PageHeader
        actions={null}
        intro={m.admin_bookings_intro()}
        title={m.admin_bookings_title()}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="bookings-course">{m.admin_bookings_filter_course()}</Label>
          <NativeSelect
            className={SELECT}
            id="bookings-course"
            onChange={(event) => {
              props.onFilter({
                course: event.target.value === ALL ? null : event.target.value,
                status: props.filter.status,
              });
            }}
            value={props.filter.course ?? ALL}
          >
            <NativeSelectOption value={ALL}>
              {m.admin_bookings_filter_all_courses()}
            </NativeSelectOption>
            {coursesOf(props.bookings, {
              chosen: props.filter.course,
              courses: props.courses,
            }).map((option) => (
              <NativeSelectOption key={option.id} value={option.id}>
                {localized(option.title, props.locale)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="bookings-status">{m.admin_bookings_filter_status()}</Label>
          <NativeSelect
            className={SELECT}
            id="bookings-status"
            onChange={(event) => {
              props.onFilter({ course: props.filter.course, status: status(event.target.value) });
            }}
            value={props.filter.status ?? ALL}
          >
            <NativeSelectOption value={ALL}>
              {m.admin_bookings_filter_all_statuses()}
            </NativeSelectOption>
            {BOOKING_STATUSES.map((candidate) => (
              <NativeSelectOption key={candidate} value={candidate}>
                {bookingStatusLabel(candidate)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
      {course === null ? null : (
        <Link
          className={`${TEXT_LINK} -my-2.5 inline-flex min-h-11 items-center`}
          params={{ courseId: course._id }}
          to="/admin/courses/$courseId"
        >
          {m.admin_bookings_to_course()}
        </Link>
      )}
      {/* Under the filters, as both download what they leave in the list. */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <p aria-live="polite" className="text-sm text-muted-foreground max-sm:w-full sm:mr-auto">
            {m.admin_bookings_shown({ shown: shown.length, total: props.bookings.length })}
          </p>
          <Button
            className="h-11"
            disabled={shown.length === 0}
            onClick={() => {
              props.onDownload({ bookings: shown, scope });
            }}
            type="button"
            variant="secondary"
          >
            {m.admin_bookings_download_csv()}
          </Button>
          <DownloadReceiptsButton
            bookings={shown}
            onDownload={props.onDownloadReceipts}
            scope={scope}
          />
        </div>
        <p className="text-sm text-muted-foreground">{m.admin_receipts_hint()}</p>
      </div>
      {shown.length === 0 ? (
        <EmptyState
          body={
            noneBooked ? m.admin_bookings_course_empty_body() : m.admin_bookings_no_match_body()
          }
          title={noneBooked ? m.admin_bookings_empty() : m.admin_bookings_no_match()}
        >
          <Button
            className="h-11"
            onClick={() => {
              props.onFilter({ course: null, status: null });
            }}
            type="button"
            variant="secondary"
          >
            {m.admin_bookings_clear_filter()}
          </Button>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {shown.map((booking) => (
            <BookingRow
              booking={booking}
              filter={props.filter}
              key={booking.id}
              locale={props.locale}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
