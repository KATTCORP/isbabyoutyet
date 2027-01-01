// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { AdminShell, NotAdminView } from "@/components/admin/admin-shell";
import type { SignOutControl } from "@/components/admin/admin-shell";
import { AllBookingsView } from "@/components/admin/all-bookings-view";
import { AdminCourseListView } from "@/components/admin/course-list-view";
import { CustomersView } from "@/components/admin/customers-view";
import type { OnDownloadReceipts } from "@/components/admin/download-receipts-button";
import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import type { DeleteCourse } from "@/components/admin/draft-actions";
import { OverviewView } from "@/components/admin/overview-view";
import type { PublishCourses } from "@/components/admin/publish-course";
import type { BookingSummary, EmailProblem } from "@/lib/admin-bookings";
import type { AdminCourseSummary } from "@/lib/admin-courses";
import type { BookingFilter } from "@/lib/booking-filter";
import type { ExportScope } from "@/lib/export-filename";
import { customersFromBookings } from "@/lib/customers";
import { m } from "@/paraglide/messages";
import { TJEJ_COURSE, bookingId, bookingSummary, courseId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

function course(overrides: Partial<AdminCourseSummary>): AdminCourseSummary {
  return {
    _id: courseId("course-1"),
    kind: "mammatraning",
    prices: [{ amountSek: 960, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 }],
    slug: "mammatraning-var-2027",
    spotsPerSession: null,
    startDate: "2027-01-19",
    status: "open",
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    weeks: 6,
    ...overrides,
  };
}

/** The day the course list is looked at, before every course here starts. */
const TODAY = "2027-01-01";

const ANNA = bookingSummary({});
const BEA_PAID = bookingSummary({
  course: TJEJ_COURSE,
  createdAt: Date.parse("2027-01-13T08:00:00.000Z"),
  id: bookingId("booking-bea"),
  paidOn: "2027-01-14",
  participant: {
    email: "bea@example.com",
    firstName: "Bea",
    lastName: "Berg",
    name: "Bea Berg",
    phone: null,
  },
  paymentMethod: "swish",
  receiptNumber: "2027-001",
  reference: "AB2222",
  status: "paid",
});
const CIA_GONE = bookingSummary({
  course: { ...TJEJ_COURSE, deleted: true },
  id: bookingId("booking-cia"),
  participant: {
    email: "cia@example.com",
    firstName: "Cia",
    lastName: "Ceder",
    name: "Cia Ceder",
    phone: null,
  },
  reference: "SBSCIAC2222",
  status: "cancelled",
});

function hrefOf(name: string | RegExp) {
  return screen.getByRole("link", { name }).getAttribute("href");
}

function rows() {
  return Array.from(document.querySelectorAll("[data-booking-row]"), (row) =>
    row.getAttribute("data-booking-row"),
  );
}

test("the admin header leads to every section", async () => {
  const signOut: SignOutControl = { onSignOut: vi.fn<() => void>(), signingOut: false };
  using _view = await renderWithRouter(
    <AdminShell email="sofie@example.com" signOut={signOut}>
      {null}
    </AdminShell>,
  );

  const nav = within(screen.getByRole("navigation", { name: m.admin_nav_label() }));
  expect(nav.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/admin",
    "/admin/courses",
    "/admin/bookings",
    "/admin/customers",
    "/admin/emails",
    "/admin/settings",
    "/admin/advanced",
  ]);
});

test("the admin header marks the section you are in, also on the pages under it", async () => {
  using view = await renderWithRouter(
    <AdminShell
      email="sofie@example.com"
      signOut={{ onSignOut: vi.fn<() => void>(), signingOut: false }}
    >
      {null}
    </AdminShell>,
  );
  await view.router.navigate({ href: "/admin/bookings/NA2222" });

  const link = (name: string) => screen.getByRole("link", { name });
  await vi.waitFor(() => {
    expect(link(m.admin_nav_bookings()).className).toContain("border-primary");
  });
  // One set of colours each: with both, the stylesheet's order picks.
  expect(link(m.admin_nav_bookings()).className).not.toContain("border-transparent");
  expect(link(m.admin_nav_overview()).className).toContain("border-transparent");
  expect(link(m.admin_nav_overview()).className).not.toContain("border-primary");
});

test("the course list shows every course with its status and bookings, linking to its editor and a copy", async () => {
  using _view = await renderWithRouter(
    <AdminCourseListView
      counts={new Map([["course-1", { booked: 3, free: 0, paid: 2, sessions: [] }]])}
      courses={[
        course({}),
        course({
          _id: courseId("course-2"),
          slug: "utkast-kurs-2027",
          status: "draft",
          title: { en: "Draft", sv: "Utkast-kurs" },
        }),
      ]}
      filter="all"
      locale="sv"
      onDelete={vi.fn<DeleteCourse>()}
      onPublish={vi.fn<PublishCourses>()}
      today={TODAY}
    />,
  );

  expect(hrefOf(/Mammaträning vår/)).toBe("/admin/courses/course-1");
  expect(document.querySelector('[data-course="mammatraning-var-2027"]')?.textContent).toContain(
    m.admin_status_open(),
  );
  expect(document.querySelector('[data-course="utkast-kurs-2027"]')?.textContent).toContain(
    m.admin_status_draft(),
  );
  // Booked counts everyone holding a place: the unpaid and the paid.
  expect(hrefOf(m.admin_course_booking_counts({ booked: 5, paid: 2 }))).toBe(
    "/admin/bookings?course=course-1",
  );
  expect(hrefOf(m.admin_course_booking_counts({ booked: 0, paid: 0 }))).toBe(
    "/admin/bookings?course=course-2",
  );
  expect(
    screen
      .getAllByRole("link", { name: m.admin_course_copy() })
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/admin/courses/new?copy=course-2", "/admin/courses/new?copy=course-1"]);
  expect(hrefOf(m.admin_new_course())).toBe("/admin/courses/new");
  expect(hrefOf(m.admin_new_single_class())).toBe("/admin/courses/new?single=true");
});

test("a single class is listed by its date, not as a start and a number of weeks", async () => {
  using _view = await renderWithRouter(
    <AdminCourseListView
      counts={new Map()}
      courses={[course({ startDate: "2026-12-29", weeks: 1 })]}
      filter="all"
      locale="sv"
      onDelete={vi.fn<DeleteCourse>()}
      onPublish={vi.fn<PublishCourses>()}
      today="2026-12-16"
    />,
  );

  const text = document.querySelector("[data-course]")?.textContent ?? "";
  expect(text).toContain("Tisdag 29 december 10:00–11:00");
  expect(text).not.toContain("veckor");
});

test("with no courses, the list says what a course is and offers the first one", async () => {
  using _view = await renderWithRouter(
    <AdminCourseListView
      counts={new Map()}
      courses={[]}
      filter="all"
      locale="sv"
      onDelete={vi.fn<DeleteCourse>()}
      onPublish={vi.fn<PublishCourses>()}
      today={TODAY}
    />,
  );

  expect(document.querySelector("[data-empty-state]")).not.toBeNull();
  expect(hrefOf(m.admin_courses_create_first())).toBe("/admin/courses/new");
});

test("a brand new site's overview says what each part is for and what to do first", async () => {
  using _view = await renderWithRouter(
    <OverviewView
      bookings={[]}
      calendarFetched={false}
      counts={new Map()}
      courseCount={0}
      drafts={[]}
      emailProblems={[]}
      hasSeller={false}
      locale="sv"
      onDeleteCourse={vi.fn<DeleteCourse>()}
      onDismissEmailProblem={vi.fn()}
      onPublish={vi.fn<PublishCourses>()}
      onRetryEmail={vi.fn()}
      openCourses={[]}
      today={TODAY}
    />,
  );

  expect(document.querySelectorAll("[data-empty-state]")).toHaveLength(2);
  expect(hrefOf(m.admin_courses_create_first())).toBe("/admin/courses/new");
  expect(hrefOf(m.admin_overview_seller_link())).toBe("/admin/settings");
  expect(document.querySelector('[data-attention="unpaid"]')).toBeNull();
  expect(hrefOf(m.admin_bookings_empty_site())).toBe("/");
});

test("the overview shows what needs Sofie, what is open with the places left, and the latest bookings", async () => {
  const open = PLACEHOLDER_COURSES.filter((candidate) => candidate.status === "open");
  const [spring] = open;
  if (!spring) {
    throw new Error("expected an open placeholder course");
  }
  const many = Array.from({ length: 7 }, (_, index) =>
    bookingSummary({ id: bookingId(`booking-${index}`), reference: `SBSMANY000${index}` }),
  );
  using _view = await renderWithRouter(
    <OverviewView
      bookings={[BEA_PAID, ...many]}
      calendarFetched
      counts={new Map()}
      courseCount={3}
      drafts={[]}
      emailProblems={[]}
      hasSeller
      locale="sv"
      onDeleteCourse={vi.fn<DeleteCourse>()}
      onDismissEmailProblem={vi.fn()}
      onPublish={vi.fn<PublishCourses>()}
      onRetryEmail={vi.fn()}
      openCourses={open}
      today={TODAY}
    />,
  );

  // Seven unpaid; the seller details are saved, so nothing is said about them.
  expect(document.querySelector('[data-attention="unpaid"]')?.textContent).toContain(
    m.admin_overview_unpaid({ count: 7 }),
  );
  expect(document.querySelector('[data-attention="seller"]')).toBeNull();
  expect(hrefOf(m.admin_overview_unpaid_link())).toBe("/admin/bookings?status=booked");
  const card = document.querySelector<HTMLElement>(`[data-open-course="${spring.slug}"]`);
  expect(card?.textContent).toContain(m.course_spots_left({ left: 1, total: 8 }));
  expect(
    Array.from(card?.querySelectorAll("a") ?? [], (link) => link.getAttribute("href")),
  ).toEqual([`/admin/bookings?course=${spring.id}`, `/admin/courses/${spring.id}`]);
  expect(rows()).toHaveLength(5);
  expect(rows()[0]).toBe("AB2222");
  expect(hrefOf(m.admin_overview_all_bookings({ count: 8 }))).toBe("/admin/bookings");
});

test("with everything paid and the seller saved there is nothing to do, and courses that aren't open say so", async () => {
  const unlimited: PublicCourse = {
    ...(PLACEHOLDER_COURSES[1] ?? PLACEHOLDER_COURSES[0]!),
    sessions: (PLACEHOLDER_COURSES[1]?.sessions ?? []).map((session) => ({
      ...session,
      spotsLeft: null,
    })),
    spotsPerSession: null,
  };
  {
    using _view = await renderWithRouter(
      <OverviewView
        bookings={[BEA_PAID]}
        calendarFetched
        counts={new Map()}
        courseCount={2}
        drafts={[]}
        emailProblems={[]}
        hasSeller
        locale="sv"
        onDeleteCourse={vi.fn<DeleteCourse>()}
        onDismissEmailProblem={vi.fn()}
        onPublish={vi.fn<PublishCourses>()}
        onRetryEmail={vi.fn()}
        openCourses={[]}
        today={TODAY}
      />,
    );
    expect(screen.getByText(m.admin_overview_all_good())).toBeTruthy();
    expect(screen.getByText(m.admin_overview_none_open())).toBeTruthy();
  }
  using _view = await renderWithRouter(
    <OverviewView
      bookings={[BEA_PAID]}
      calendarFetched
      counts={new Map()}
      courseCount={2}
      drafts={[]}
      emailProblems={[]}
      hasSeller
      locale="sv"
      onDeleteCourse={vi.fn<DeleteCourse>()}
      onDismissEmailProblem={vi.fn()}
      onPublish={vi.fn<PublishCourses>()}
      onRetryEmail={vi.fn()}
      openCourses={[unlimited]}
      today={TODAY}
    />,
  );
  expect(screen.getByText(m.admin_overview_no_limit())).toBeTruthy();
});

test("until a calendar app has fetched the admin's own calendar address, the overview asks them to add it", async () => {
  for (const calendarFetched of [false, true]) {
    using _view = await renderWithRouter(
      <OverviewView
        bookings={[]}
        calendarFetched={calendarFetched}
        counts={new Map()}
        courseCount={0}
        drafts={[]}
        emailProblems={[]}
        hasSeller
        locale="sv"
        onDeleteCourse={vi.fn<DeleteCourse>()}
        onDismissEmailProblem={vi.fn()}
        onPublish={vi.fn<PublishCourses>()}
        onRetryEmail={vi.fn()}
        openCourses={[]}
        today={TODAY}
      />,
    );
    const todo = document.querySelector('[data-attention="calendar"]');
    if (calendarFetched) {
      // Fetched once: nothing left to do.
      expect(todo).toBeNull();
      expect(screen.getByText(m.admin_overview_all_good())).toBeTruthy();
    } else {
      expect(todo?.textContent).toContain(m.admin_overview_calendar());
      expect(hrefOf(m.admin_overview_calendar_link())).toBe("/admin/settings#calendar");
      expect(screen.queryByText(m.admin_overview_all_good())).toBeNull();
    }
  }
});

test("emails that didn't arrive are the first to-do, each leading to its booking and marked done from there", async () => {
  const onDismiss = vi.fn<(id: EmailProblem["id"]) => Promise<void>>().mockResolvedValue(undefined);
  const onRetry = vi.fn<(id: EmailProblem["id"]) => Promise<void>>().mockResolvedValue(undefined);
  const problem: EmailProblem = {
    attempts: 1,
    bookingId: bookingId("booking-anna"),
    course: { deleted: false, id: courseId("course-mamma"), title: TJEJ_COURSE.title },
    // SAFETY: a Convex id is a string with a type-level brand; it never leaves the test.
    id: "delivery-1" as EmailProblem["id"],
    kind: "confirmation",
    participantName: "Anna Andersson",
    problem: "Permanent/General: The email account that you tried to reach does not exist.",
    reference: "NA2222",
    retryable: false,
    status: "bounced",
    statusAt: Date.parse("2027-01-12T09:30:04.000Z"),
    to: "anna@example.com",
  };
  using _view = await renderWithRouter(
    <OverviewView
      bookings={[BEA_PAID]}
      calendarFetched
      counts={new Map()}
      courseCount={1}
      drafts={[]}
      emailProblems={[
        problem,
        {
          ...problem,
          course: { ...problem.course, deleted: true },
          // SAFETY: a Convex id is a string with a type-level brand; it never leaves the test.
          id: "delivery-2" as EmailProblem["id"],
          kind: "receipt",
          problem: null,
          reference: "GONE22",
          status: "complained",
        },
        {
          ...problem,
          attempts: 12,
          course: { ...problem.course, deleted: true },
          // SAFETY: a Convex id is a string with a type-level brand; it never leaves the test.
          id: "delivery-3" as EmailProblem["id"],
          participantName: "Cecilia Carlsson",
          problem:
            "Gave up after 12 attempts: Resend rejected the message (503): internal_server_error",
          reference: "GAVEUP",
          retryable: true,
          status: "gave_up",
        },
      ]}
      hasSeller
      locale="sv"
      onDeleteCourse={vi.fn<DeleteCourse>()}
      onDismissEmailProblem={onDismiss}
      onPublish={vi.fn<PublishCourses>()}
      onRetryEmail={onRetry}
      openCourses={[]}
      today={TODAY}
    />,
  );

  const todo = document.querySelector<HTMLElement>('[data-attention="emails"]');
  expect(todo?.textContent).toContain(m.admin_overview_email_problems({ count: 3 }));
  expect(todo?.textContent).toContain(
    m.admin_overview_email_problem_line({
      email: m.admin_sent_email_confirmation(),
      name: "Anna Andersson",
      status: m.admin_sent_email_status_bounced(),
    }),
  );
  expect(todo?.textContent).toContain("does not exist");
  expect(screen.queryByText(m.admin_overview_all_good())).toBeNull();
  // Each leads to its booking, also when the course is deleted.
  expect(
    screen
      .getAllByRole("link", { name: m.admin_overview_email_problem_open() })
      .map((link) => link.getAttribute("href")),
  ).toEqual(["/admin/bookings/NA2222", "/admin/bookings/GONE22", "/admin/bookings/GAVEUP"]);
  const gone = document.querySelector<HTMLElement>('[data-email-problem="GONE22"]');
  expect(gone?.textContent).toContain(
    m.admin_overview_email_problem_line({
      email: m.admin_sent_email_receipt(),
      name: "Anna Andersson",
      status: m.admin_sent_email_status_complained(),
    }),
  );
  // Retried for a day and never sent: a to-do like a bounce, saying so.
  expect(document.querySelector('[data-email-problem="GAVEUP"]')?.textContent).toContain(
    "Bekräftelse till Cecilia Carlsson: kom aldrig fram, gav upp efter 12 försök",
  );
  const [first] = screen.getAllByRole("button", { name: m.admin_overview_email_problem_dismiss() });
  if (!first) {
    throw new Error("expected a button");
  }
  fireEvent.click(first);
  expect(onDismiss).toHaveBeenCalledExactlyOnceWith("delivery-1");
  // Only the one never sent for a reason of ours can be tried again, from here.
  const retries = document.querySelectorAll<HTMLButtonElement>("[data-email-problem-retry]");
  expect(retries).toHaveLength(1);
  expect(retries[0]?.closest("[data-email-problem]")?.getAttribute("data-email-problem")).toBe(
    "GAVEUP",
  );
  retries[0]?.click();
  expect(onRetry).toHaveBeenCalledWith("delivery-3");
});

type BookingsProps = {
  bookings: ReadonlyArray<BookingSummary>;
  courses: ReadonlyArray<AdminCourseSummary>;
  filter: BookingFilter;
};

async function renderBookings(props: BookingsProps) {
  const onFilter = vi.fn<(filter: BookingFilter) => void>();
  const onDownload = vi.fn<Parameters<typeof AllBookingsView>[0]["onDownload"]>();
  const onDownloadReceipts = vi.fn<OnDownloadReceipts>().mockResolvedValue(undefined);
  const view = await renderWithRouter(
    <AllBookingsView
      bookings={props.bookings}
      courses={props.courses}
      filter={props.filter}
      locale="sv"
      onDownload={onDownload}
      onDownloadReceipts={onDownloadReceipts}
      onFilter={onFilter}
    />,
  );
  return Object.assign(view, { onDownload, onDownloadReceipts, onFilter });
}

const NO_FILTER: BookingFilter = { course: null, status: null };

test("receipts download for the paid bookings the filter shows, a deleted course's too", async () => {
  const goneAndPaid = bookingSummary({
    course: { ...TJEJ_COURSE, deleted: true, id: courseId("course-gone") },
    id: bookingId("booking-disa"),
    paidOn: "2027-01-15",
    paymentMethod: "swish",
    receiptNumber: "2027-002",
    reference: "DS2222",
    status: "paid",
  });
  const bookings = [goneAndPaid, BEA_PAID, ANNA];
  using view = await renderBookings({ bookings, courses: [], filter: NO_FILTER });

  fireEvent.click(screen.getByRole("button", { name: m.admin_receipts_download({ count: 2 }) }));
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({
    bookingIds: [goneAndPaid.id, BEA_PAID.id],
    kind: "zip",
    scope: { course: null, status: null },
  });
});

test("the receipts button follows the filter, saying how many, and is off when none shown is paid", async () => {
  const bookings = [BEA_PAID, ANNA];
  {
    using view = await renderBookings({
      bookings,
      courses: [course({ _id: BEA_PAID.course.id, slug: "tjejpasset-var-2027" })],
      filter: { course: BEA_PAID.course.id, status: "paid" },
    });
    fireEvent.click(screen.getByRole("button", { name: m.admin_receipts_download_one() }));
    expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({
      bookingIds: [BEA_PAID.id],
      kind: "zip",
      scope: { course: "tjejpasset-var-2027", status: "paid" },
    });
  }
  using _view = await renderBookings({
    bookings,
    courses: [],
    filter: { course: null, status: "booked" },
  });
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: m.admin_receipts_download_none() })
      .disabled,
  ).toBe(true);
});

test("every booking is listed with its course, days, amount and reference, linking to its own page", async () => {
  using _view = await renderBookings({
    bookings: [BEA_PAID, ANNA, CIA_GONE],
    courses: [],
    filter: NO_FILTER,
  });

  expect(rows()).toEqual(["AB2222", "NA2222", "SBSCIAC2222"]);
  const anna = document.querySelector<HTMLElement>('[data-booking-row="NA2222"]');
  for (const expected of [
    "Anna Andersson",
    "Mammaträning vår",
    "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00",
    "NA2222",
    m.admin_booking_status_booked(),
  ]) {
    expect(anna?.textContent).toContain(expected);
  }
  expect(anna?.querySelector("a")?.getAttribute("href")).toBe("/admin/bookings/NA2222");
  const cia = document.querySelector('[data-booking-row="SBSCIAC2222"]');
  expect(cia?.querySelector("a")?.getAttribute("href")).toBe("/admin/bookings/SBSCIAC2222");
  expect(cia?.textContent).toContain(m.admin_bookings_course_deleted());
  // No address anywhere in the list.
  expect(document.body.textContent).not.toContain("Exempelgatan");
});

test("the list filters by course and by status, and the download is what the filter shows", async () => {
  const view = await renderBookings({
    bookings: [BEA_PAID, ANNA, CIA_GONE],
    courses: [],
    filter: { course: TJEJ_COURSE.id, status: "paid" },
  });
  using _view = view;

  expect(rows()).toEqual(["AB2222"]);
  // The booking's page knows the way back to this very list.
  expect(document.querySelector("[data-booking-row] a")?.getAttribute("href")).toBe(
    "/admin/bookings/AB2222?course=course-tjej&status=paid",
  );
  expect(screen.getByText(m.admin_bookings_shown({ shown: 1, total: 3 }))).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.admin_bookings_download_csv() }));
  expect(view.onDownload.mock.calls[0]?.[0].bookings.map((booking) => booking.reference)).toEqual([
    "AB2222",
  ]);

  // Let in for free is a status of its own: "Gratis".
  const statuses = within(screen.getByLabelText(m.admin_bookings_filter_status()))
    .getAllByRole("option")
    .map((option) => option.textContent);
  expect(statuses).toContain(m.admin_booking_status_free());
  fireEvent.change(screen.getByLabelText(m.admin_bookings_filter_status()), {
    target: { value: "free" },
  });
  expect(view.onFilter).toHaveBeenLastCalledWith({ course: TJEJ_COURSE.id, status: "free" });
  fireEvent.change(screen.getByLabelText(m.admin_bookings_filter_status()), {
    target: { value: "cancelled" },
  });
  expect(view.onFilter).toHaveBeenLastCalledWith({ course: TJEJ_COURSE.id, status: "cancelled" });
  fireEvent.change(screen.getByLabelText(m.admin_bookings_filter_status()), {
    target: { value: "" },
  });
  expect(view.onFilter).toHaveBeenLastCalledWith({ course: TJEJ_COURSE.id, status: null });
  fireEvent.change(screen.getByLabelText(m.admin_bookings_filter_course()), {
    target: { value: "course-mamma" },
  });
  expect(view.onFilter).toHaveBeenLastCalledWith({ course: "course-mamma", status: "paid" });
  fireEvent.change(screen.getByLabelText(m.admin_bookings_filter_course()), {
    target: { value: "" },
  });
  expect(view.onFilter).toHaveBeenLastCalledWith({ course: null, status: "paid" });
});

test("the course filter lists courses in the course list's order, deleted ones last", async () => {
  const gone = bookingSummary({
    course: { ...TJEJ_COURSE, deleted: true, id: courseId("course-gone") },
    id: bookingId("booking-gone"),
    reference: "SBSGONE2222",
  });
  using _view = await renderBookings({
    bookings: [gone, BEA_PAID, ANNA],
    courses: [course({ _id: ANNA.course.id }), course({ _id: TJEJ_COURSE.id })],
    filter: NO_FILTER,
  });

  const select = screen.getByLabelText<HTMLSelectElement>(m.admin_bookings_filter_course());
  expect(Array.from(select.options, (option) => option.value)).toEqual([
    "",
    "course-mamma",
    "course-tjej",
    "course-gone",
  ]);
});

test("with a course chosen, the files are named after it and the page leads to it", async () => {
  using view = await renderBookings({
    bookings: [BEA_PAID, ANNA],
    courses: [course({ _id: TJEJ_COURSE.id, slug: "tjejpasset-var-2027" })],
    filter: { course: TJEJ_COURSE.id, status: null },
  });

  expect(hrefOf(m.admin_bookings_to_course())).toBe("/admin/courses/course-tjej");
  fireEvent.click(screen.getByRole("button", { name: m.admin_bookings_download_csv() }));
  expect(view.onDownload).toHaveBeenLastCalledWith({
    bookings: [BEA_PAID],
    scope: { course: "tjejpasset-var-2027", status: null },
  });
  fireEvent.click(screen.getByRole("button", { name: m.admin_receipts_download_one() }));
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({
    bookingIds: [BEA_PAID.id],
    kind: "zip",
    scope: { course: "tjejpasset-var-2027", status: null },
  });
});

test("with a deleted course chosen, the files are named after its Swedish title", async () => {
  const scope: ExportScope = { course: "Tjejpasset vår", status: "paid" };
  using view = await renderBookings({
    bookings: [ANNA, BEA_PAID],
    courses: [],
    filter: { course: TJEJ_COURSE.id, status: "paid" },
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_bookings_download_csv() }));
  expect(view.onDownload).toHaveBeenLastCalledWith({ bookings: [BEA_PAID], scope });
  fireEvent.click(screen.getByRole("button", { name: m.admin_receipts_download_one() }));
  expect(view.onDownloadReceipts).toHaveBeenLastCalledWith({
    bookingIds: [BEA_PAID.id],
    kind: "zip",
    scope,
  });
});

test("a course nobody has booked is still the one chosen, and the list says so", async () => {
  using _view = await renderBookings({
    bookings: [BEA_PAID],
    courses: [course({}), course({ _id: courseId("course-2") })],
    filter: { course: "course-1", status: null },
  });

  const select = screen.getByLabelText<HTMLSelectElement>(m.admin_bookings_filter_course());
  expect(select.value).toBe("course-1");
  expect(Array.from(select.options, (option) => option.value)).toEqual([
    "",
    "course-1",
    "course-tjej",
  ]);
  expect(document.querySelector("[data-empty-state]")?.textContent).toContain(
    m.admin_bookings_course_empty_body(),
  );
});

test("a filter that matches nothing says so and offers the way back, with nothing to download", async () => {
  const view = await renderBookings({
    bookings: [ANNA],
    courses: [],
    filter: { course: null, status: "paid" },
  });
  using _view = view;

  expect(rows()).toEqual([]);
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: m.admin_bookings_download_csv() })
      .disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: m.admin_bookings_clear_filter() }));
  expect(view.onFilter).toHaveBeenCalledWith(NO_FILTER);
});

test("with no bookings at all, the page says when they appear and where to go", async () => {
  using _view = await renderBookings({ bookings: [], courses: [], filter: NO_FILTER });

  expect(document.querySelector("[data-empty-state]")?.textContent).toContain(
    m.admin_bookings_empty_body(),
  );
  expect(hrefOf(m.admin_bookings_empty_courses())).toBe("/admin/courses");
  expect(screen.queryByRole("button", { name: m.admin_bookings_download_csv() })).toBeNull();
});

test("customers are one row per person, with their bookings inside, and no address", async () => {
  const again = bookingSummary({
    course: TJEJ_COURSE,
    createdAt: Date.parse("2027-01-15T08:00:00.000Z"),
    id: bookingId("booking-anna-2"),
    reference: "NA3333",
  });
  using _view = await renderWithRouter(
    <CustomersView customers={customersFromBookings([again, BEA_PAID, ANNA])} locale="sv" />,
  );

  const customers = document.querySelectorAll<HTMLElement>("[data-customer]");
  expect(Array.from(customers, (customer) => customer.dataset["customer"])).toEqual([
    "anna@example.com",
    "bea@example.com",
  ]);
  const anna = customers[0];
  if (!anna) {
    throw new Error("expected a customer");
  }
  const summary = anna.querySelector("summary")?.textContent ?? "";
  expect(summary).toContain("Anna Andersson");
  expect(summary).toContain("anna@example.com");
  expect(summary).toContain(m.admin_customers_bookings({ count: 2 }));
  expect(summary).toContain("Tjejpasset vår, Mammaträning vår");
  expect(
    Array.from(anna.querySelectorAll("[data-booking-row]"), (row) =>
      row.getAttribute("data-booking-row"),
    ),
  ).toEqual(["NA3333", "NA2222"]);
  expect(anna.querySelector("[data-booking-row] a")?.getAttribute("href")).toBe(
    "/admin/bookings/NA3333",
  );
});

test("with no customers, the page says who will be listed", async () => {
  using _view = await renderWithRouter(<CustomersView customers={[]} locale="sv" />);

  expect(document.querySelector("[data-empty-state]")?.textContent).toContain(
    m.admin_customers_empty_body(),
  );
});

test("a signed-in non-admin is told so and can sign out", async () => {
  const signOut: SignOutControl = { onSignOut: vi.fn<() => void>(), signingOut: false };
  using _view = await renderWithRouter(
    <NotAdminView email="deltagare@example.com" signOut={signOut} />,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(m.admin_not_admin_title());
  expect(screen.getByText(m.admin_not_admin_body({ email: "deltagare@example.com" }))).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: m.admin_sign_out() }));
  expect(signOut.onSignOut).toHaveBeenCalledOnce();
});

test("deleting a course asks first", async () => {
  const onDelete = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  using _view = await renderWithRouter(
    <DeleteCourseButton
      draft={false}
      onDelete={onDelete}
      title="Tjejträning"
      trigger={<button type="button">{m.admin_delete_course()}</button>}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: m.admin_delete_course() }));
  expect(await screen.findByText(m.admin_delete_title({ title: "Tjejträning" }))).toBeTruthy();
  expect(screen.getByText(m.admin_delete_description())).toBeTruthy();
  expect(onDelete).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: m.admin_delete_confirm() }));
  await vi.waitFor(() => {
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
