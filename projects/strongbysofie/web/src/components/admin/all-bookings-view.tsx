import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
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
import { localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Which bookings the page shows: `null` is "all". It lives in the page's address. */
export type BookingFilter = {
  /** A course id. */
  readonly course: string | null;
  readonly status: BookingStatus | null;
};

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
 * Every course that has a booking, once, in the admin's course order
 * (`courseOrder`: drafts, open, full, past). A course missing from it
 * (deleted) comes last, in the order its newest booking comes.
 */
function coursesOf(bookings: ReadonlyArray<BookingSummary>, courseOrder: ReadonlyArray<string>) {
  const courses = new Map<string, BookingSummary["course"]>();
  for (const booking of bookings) {
    if (!courses.has(booking.course.id)) {
      courses.set(booking.course.id, booking.course);
    }
  }
  const rank = (id: string) => {
    const index = courseOrder.indexOf(id);
    return index === -1 ? courseOrder.length : index;
  };
  return [...courses.values()].toSorted((a, b) => rank(a.id) - rank(b.id));
}

function status(value: string) {
  return BOOKING_STATUSES.find((candidate) => candidate === value) ?? null;
}

/**
 * Every booking across the courses, newest first, to filter by course and
 * by status. Each row leads to the booking's card on its course's page;
 * "Ladda ner CSV" exports what the filter shows, and "Ladda ner kvitton" the
 * receipts of the paid ones among them.
 *
 * @internal Exported for tests.
 */
export function AllBookingsView(props: {
  bookings: ReadonlyArray<BookingSummary>;
  /** Course ids in the admin's order (`orderedCourses`), for the course filter. */
  courseOrder: ReadonlyArray<string>;
  filter: BookingFilter;
  locale: Locale;
  onDownload: (bookings: ReadonlyArray<BookingSummary>) => void;
  onDownloadReceipts: OnDownloadReceipts;
  onFilter: (filter: BookingFilter) => void;
}) {
  const shown = filteredBookings(props.bookings, props.filter);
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
            {coursesOf(props.bookings, props.courseOrder).map((course) => (
              <NativeSelectOption key={course.id} value={course.id}>
                {localized(course.title, props.locale)}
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
              props.onDownload(shown);
            }}
            type="button"
            variant="secondary"
          >
            {m.admin_bookings_download_csv()}
          </Button>
          <DownloadReceiptsButton
            bookings={shown}
            courseSlug={null}
            onDownload={props.onDownloadReceipts}
          />
        </div>
        <p className="text-sm text-muted-foreground">{m.admin_receipts_hint()}</p>
      </div>
      {shown.length === 0 ? (
        <EmptyState body={m.admin_bookings_no_match_body()} title={m.admin_bookings_no_match()}>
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
              key={booking.id}
              locale={props.locale}
              onDownloadReceipts={props.onDownloadReceipts}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
