// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";

import { AdminCourseListView } from "@/components/admin/course-list-view";
import type { DeleteCourse } from "@/components/admin/draft-actions";
import { OverviewView } from "@/components/admin/overview-view";
import type { PublishCourses } from "@/components/admin/publish-course";
import { NO_BOOKINGS } from "@/lib/admin-courses";
import type { AdminCourseSummary, CourseBookingCount, CourseFilter } from "@/lib/admin-courses";
import { m } from "@/paraglide/messages";
import { adminCourse, courseId } from "@/test/adminFixtures";
import { renderWithRouter } from "@/test/renderWithRouter";

const TODAY = "2026-12-16";

const NEW_YEAR = adminCourse({
  _id: courseId("new-year"),
  prices: [{ amountSek: 100, sessionsPerWeek: 1 }],
  slug: "nyarspass-2027",
  startDate: "2027-01-05",
  status: "draft",
  title: { en: "New Year class", sv: "Nyårspass" },
  weeks: 1,
});
const CHRISTMAS = adminCourse({
  _id: courseId("christmas"),
  prices: [{ amountSek: 100, sessionsPerWeek: 1 }],
  slug: "julpass-2026",
  startDate: "2026-12-29",
  status: "draft",
  title: { en: "Christmas class", sv: "Julpass" },
  weeks: 1,
});
/** Never published, and its date has passed. */
const LUCIA = adminCourse({
  _id: courseId("lucia"),
  slug: "luciapass-2026",
  startDate: "2026-12-12",
  status: "draft",
  title: { en: "Lucia class", sv: "Luciapass" },
  weeks: 1,
});
const SPRING = adminCourse({ _id: courseId("spring"), slug: "mammatraning-var-2027" });
const FULL = adminCourse({
  _id: courseId("full"),
  slug: "tjejpasset-var-2027",
  startDate: "2027-01-12",
  title: { en: "Women's muay thai, spring", sv: "Tjejpasset vår" },
});
const AUTUMN = adminCourse({
  _id: courseId("autumn"),
  slug: "mammatraning-host-2026",
  startDate: "2026-09-01",
  status: "closed",
  title: { en: "Postnatal training, autumn", sv: "Mammaträning höst" },
});

const COUNTS = new Map<string, CourseBookingCount>([
  ["spring", { booked: 2, free: 0, paid: 3, sessions: [{ id: "tue", spotsLeft: 3 }] }],
  // Still `open`, but nobody fits on its only day.
  ["full", { booked: 0, free: 0, paid: 8, sessions: [{ id: "tue", spotsLeft: 0 }] }],
]);

/** `COUNTS`, with one place taken on a course: unpaid, paid or let in for free. */
function bookedOn(id: string, kind: "booked" | "free" | "paid") {
  const count: CourseBookingCount = { ...NO_BOOKINGS, [kind]: 1 };
  return new Map([...COUNTS, [id, count] as const]);
}

type ListProps = {
  counts: ReadonlyMap<string, CourseBookingCount>;
  courses: ReadonlyArray<AdminCourseSummary>;
  filter: CourseFilter;
  onDelete: DeleteCourse;
  onPublish: PublishCourses;
};

async function renderList(overrides: Partial<ListProps>) {
  const props: ListProps = {
    counts: COUNTS,
    courses: [],
    filter: "all",
    onDelete: deleting(),
    onPublish: publishing(),
    ...overrides,
  };
  return await renderWithRouter(
    <AdminCourseListView
      counts={props.counts}
      courses={props.courses}
      filter={props.filter}
      locale="sv"
      onDelete={props.onDelete}
      onPublish={props.onPublish}
      today={TODAY}
    />,
  );
}

function publishing() {
  return vi.fn<PublishCourses>().mockResolvedValue(undefined);
}

function deleting() {
  return vi.fn<DeleteCourse>().mockResolvedValue(undefined);
}

function deleteButton(element: HTMLElement, title: string) {
  return within(element).queryByRole("button", { name: m.admin_delete_row_label({ title }) });
}

function listed() {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-course]"), (element) => [
    element.dataset["course"],
    element.dataset["group"],
  ]);
}

function row(slug: string) {
  const element = document.querySelector<HTMLElement>(`[data-course="${slug}"]`);
  if (!element) {
    throw new Error(`no row for ${slug}`);
  }
  return element;
}

test("the list puts drafts first, then open, full and past courses, under headings", async () => {
  using _view = await renderList({
    courses: [AUTUMN, SPRING, FULL, NEW_YEAR, CHRISTMAS],
    filter: "all",
    onPublish: publishing(),
  });

  expect(listed()).toEqual([
    ["julpass-2026", "draft"],
    ["nyarspass-2027", "draft"],
    ["mammatraning-var-2027", "open"],
    ["tjejpasset-var-2027", "full"],
    ["mammatraning-host-2026", "past"],
  ]);
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
  ).toEqual([
    m.admin_course_group_heading({ count: 2, heading: m.admin_course_group_draft() }),
    m.admin_course_group_heading({ count: 1, heading: m.admin_course_group_open() }),
    m.admin_course_group_heading({ count: 1, heading: m.admin_course_group_full() }),
    m.admin_course_group_heading({ count: 1, heading: m.admin_course_group_past() }),
  ]);
});

test("full and past courses are greyed out with the reason; drafts are highlighted with Publicera", async () => {
  using _view = await renderList({
    courses: [AUTUMN, SPRING, FULL, CHRISTMAS],
    filter: "all",
    onPublish: publishing(),
  });

  expect(row("tjejpasset-var-2027").dataset["quiet"]).toBe("");
  expect(row("tjejpasset-var-2027").textContent).toContain(m.admin_status_full());
  expect(row("mammatraning-host-2026").dataset["quiet"]).toBe("");
  expect(row("mammatraning-host-2026").textContent).toContain(m.admin_status_closed());
  // Still a way into them.
  expect(
    within(row("mammatraning-host-2026")).getByRole("link", { name: /Mammaträning höst/ }),
  ).toBeTruthy();

  expect(row("mammatraning-var-2027").dataset["quiet"]).toBeUndefined();
  expect(row("julpass-2026").dataset["quiet"]).toBeUndefined();
  expect(row("julpass-2026").className).toContain("bg-primary/10");
  expect(within(row("julpass-2026")).getByRole("button", { name: m.admin_publish() })).toBeTruthy();
  expect(
    within(row("mammatraning-var-2027")).queryByRole("button", { name: m.admin_publish() }),
  ).toBeNull();
  // One draft: nothing to publish together.
  expect(screen.queryByRole("button", { name: m.admin_publish_many() })).toBeNull();
});

test("each row shows when, the days with places left, and the bookings", async () => {
  using _view = await renderList({
    courses: [SPRING, FULL, CHRISTMAS],
    filter: "all",
    onPublish: publishing(),
  });

  const spring = row("mammatraning-var-2027").textContent;
  expect(spring).toContain(m.admin_course_round_when({ start: "19 januari 2027", weeks: 6 }));
  expect(spring).toContain("Tisdagar 10:00–11:00");
  expect(spring).toContain(m.course_spots_left({ left: 3, total: 8 }));
  expect(spring).toContain(m.admin_course_booking_counts({ booked: 5, paid: 3 }));
  expect(row("tjejpasset-var-2027").textContent).toContain(m.course_status_full());
  // A draft has nothing booked: every place is free. A single class by its date.
  const christmas = row("julpass-2026").textContent;
  expect(christmas).toContain("29 december 2026");
  expect(christmas).toContain("Tisdag 29 december 10:00–11:00");
  expect(christmas).toContain(m.course_spots_left({ left: 8, total: 8 }));
  expect(christmas).not.toContain("veckor");
});

test("publishing a draft asks first, saying what it does, then publishes that course", async () => {
  const onPublish = publishing();
  using _view = await renderList({ courses: [SPRING, CHRISTMAS], filter: "all", onPublish });

  fireEvent.click(within(row("julpass-2026")).getByRole("button", { name: m.admin_publish() }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain(m.admin_publish_title({ title: "Julpass" }));
  expect(dialog.textContent).toContain(m.admin_publish_description());
  expect(dialog.textContent).toContain("29 december 2026 · 100\u00A0kr");
  expect(onPublish).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_publish_confirm() }));
  await vi.waitFor(() => {
    expect(onPublish).toHaveBeenCalledExactlyOnceWith(["christmas"]);
  });
});

test("a refused publish says why and leaves the question open", async () => {
  const onPublish = vi.fn<PublishCourses>().mockRejectedValue(new Error("Datumet har passerat."));
  using _view = await renderList({ courses: [CHRISTMAS], filter: "all", onPublish });

  fireEvent.click(screen.getByRole("button", { name: m.admin_publish() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_publish_confirm() }));

  expect((await screen.findByRole("alert")).textContent).toBe("Datumet har passerat.");
  expect(screen.getByRole("alertdialog")).toBeTruthy();
});

test("several drafts are published together: the ones ticked, after the question", async () => {
  const onPublish = publishing();
  using _view = await renderList({
    courses: [SPRING, NEW_YEAR, CHRISTMAS],
    filter: "all",
    onPublish,
  });

  fireEvent.click(screen.getByRole("button", { name: m.admin_publish_many() }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain(m.admin_publish_many_description());
  const boxes = within(dialog).getAllByRole<HTMLInputElement>("checkbox");
  expect(boxes.map((box) => [box.value, box.checked])).toEqual([
    ["christmas", false],
    ["new-year", false],
  ]);

  // Nothing ticked: it says so and publishes nothing.
  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_publish_many_confirm() }));
  expect((await within(dialog).findByRole("alert")).textContent).toBe(m.admin_publish_many_none());
  expect(onPublish).not.toHaveBeenCalled();

  fireEvent.click(boxes[1]!);
  fireEvent.click(boxes[0]!);
  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_publish_many_confirm() }));
  await vi.waitFor(() => {
    // In the list's order, whatever order they were ticked in.
    expect(onPublish).toHaveBeenCalledExactlyOnceWith(["christmas", "new-year"]);
  });
});

test("a failed bulk publish says why in the dialog", async () => {
  const onPublish = vi.fn<PublishCourses>().mockRejectedValue(new Error("1 av 2 gick inte."));
  using _view = await renderList({ courses: [NEW_YEAR, CHRISTMAS], filter: "all", onPublish });

  fireEvent.click(screen.getByRole("button", { name: m.admin_publish_many() }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getAllByRole("checkbox")[0]!);
  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_publish_many_confirm() }));

  expect((await within(dialog).findByRole("alert")).textContent).toBe("1 av 2 gick inte.");
});

test("the filter shows one part of the list, and says when it is empty", async () => {
  {
    using _view = await renderList({
      courses: [AUTUMN, SPRING, FULL, CHRISTMAS],
      filter: "upcoming",
      onPublish: publishing(),
    });
    expect(listed().map(([slug]) => slug)).toEqual([
      "mammatraning-var-2027",
      "tjejpasset-var-2027",
    ]);
    const nav = within(screen.getByRole("navigation", { name: m.admin_courses_filter_label() }));
    expect(
      nav.getAllByRole("link").map((link) => [link.getAttribute("href"), link.ariaCurrent]),
    ).toEqual([
      ["/admin/courses", null],
      ["/admin/courses?show=upcoming", "page"],
      ["/admin/courses?show=draft", null],
      ["/admin/courses?show=past", null],
    ]);
  }
  {
    using _view = await renderList({
      courses: [AUTUMN, SPRING],
      filter: "past",
      onPublish: publishing(),
    });
    expect(listed().map(([slug]) => slug)).toEqual(["mammatraning-host-2026"]);
  }
  using _view = await renderList({ courses: [SPRING], filter: "draft", onPublish: publishing() });
  expect(listed()).toEqual([]);
  expect(document.querySelector("[data-no-courses]")?.textContent).toBe(
    m.admin_courses_filter_none(),
  );
});

test("a draft without bookings can be deleted from the list, after a question", async () => {
  const onDelete = deleting();
  using success = vi.spyOn(toast, "success");
  using _view = await renderList({
    courses: [SPRING, CHRISTMAS],
    filter: "all",
    onDelete,
    onPublish: publishing(),
  });

  expect(row("julpass-2026").querySelector("[data-past-draft]")).toBeNull();
  expect(deleteButton(row("mammatraning-var-2027"), "Mammaträning vår")).toBeNull();
  fireEvent.click(deleteButton(row("julpass-2026"), "Julpass")!);
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog.textContent).toContain(m.admin_delete_title({ title: "Julpass" }));
  expect(dialog.textContent).toContain(m.admin_delete_draft_description());
  expect(onDelete).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole("button", { name: m.admin_delete_confirm() }));
  await vi.waitFor(() => {
    expect(success).toHaveBeenCalledExactlyOnceWith(m.admin_delete_done({ title: "Julpass" }));
  });
  expect(onDelete).toHaveBeenCalledExactlyOnceWith("christmas");
});

test("a failed delete says so", async () => {
  using error = vi.spyOn(toast, "error");
  using _view = await renderList({
    courses: [CHRISTMAS],
    filter: "all",
    onDelete: vi.fn<DeleteCourse>().mockRejectedValue(new Error("offline")),
    onPublish: publishing(),
  });

  fireEvent.click(deleteButton(row("julpass-2026"), "Julpass")!);
  fireEvent.click(await screen.findByRole("button", { name: m.admin_delete_confirm() }));
  await vi.waitFor(() => {
    expect(error).toHaveBeenCalledExactlyOnceWith(m.admin_delete_failed());
  });
});

test.each(["booked", "paid", "free"] as const)(
  "a draft with a booking (%s) can be published but not deleted from the list",
  async (kind) => {
    using _view = await renderList({
      counts: bookedOn("christmas", kind),
      courses: [CHRISTMAS],
      filter: "all",
      onPublish: publishing(),
    });

    const christmas = row("julpass-2026");
    expect(within(christmas).getByRole("button", { name: m.admin_publish() })).toBeTruthy();
    expect(deleteButton(christmas, "Julpass")).toBeNull();
  },
);

test("a draft whose date has passed suggests deleting it instead of publishing it", async () => {
  using _view = await renderList({ courses: [LUCIA], filter: "all", onPublish: publishing() });

  const lucia = row("luciapass-2026");
  expect(within(lucia).queryByRole("button", { name: m.admin_publish() })).toBeNull();
  expect(within(lucia).getByText(m.admin_draft_past())).toBeTruthy();
  expect(deleteButton(lucia, "Luciapass")).toBeTruthy();
  expect(within(lucia).getByRole("link", { name: m.admin_course_copy() })).toBeTruthy();
});

test("a past draft with a booking suggests closing or copying it", async () => {
  using _view = await renderList({
    counts: bookedOn("lucia", "booked"),
    courses: [LUCIA],
    filter: "all",
    onPublish: publishing(),
  });

  const lucia = row("luciapass-2026");
  expect(within(lucia).queryByRole("button")).toBeNull();
  expect(within(lucia).getByText(m.admin_draft_past_booked())).toBeTruthy();
  expect(within(lucia).getByRole("link", { name: m.admin_course_copy() })).toBeTruthy();
});

test("Publicera flera offers only drafts that can still be published, when there are several", async () => {
  {
    using _view = await renderList({
      courses: [LUCIA, CHRISTMAS],
      filter: "all",
      onPublish: publishing(),
    });
    expect(screen.queryByRole("button", { name: m.admin_publish_many() })).toBeNull();
  }
  using _view = await renderList({
    courses: [LUCIA, NEW_YEAR, CHRISTMAS],
    filter: "all",
    onPublish: publishing(),
  });
  fireEvent.click(screen.getByRole("button", { name: m.admin_publish_many() }));
  const boxes = within(await screen.findByRole("alertdialog")).getAllByRole<HTMLInputElement>(
    "checkbox",
  );
  expect(boxes.map((box) => box.value)).toEqual(["christmas", "new-year"]);
});

type OverviewProps = {
  counts: ReadonlyMap<string, CourseBookingCount>;
  drafts: ReadonlyArray<AdminCourseSummary>;
  onDelete: DeleteCourse;
  onPublish: PublishCourses;
};

async function renderOverview(overrides: Partial<OverviewProps>) {
  const props: OverviewProps = {
    counts: COUNTS,
    drafts: [],
    onDelete: deleting(),
    onPublish: publishing(),
    ...overrides,
  };
  return await renderWithRouter(
    <OverviewView
      bookings={[]}
      calendarFetched
      counts={props.counts}
      courseCount={props.drafts.length}
      drafts={props.drafts}
      emailProblems={[]}
      hasSeller
      locale="sv"
      onDeleteCourse={props.onDelete}
      onDismissEmailProblem={vi.fn()}
      onPublish={props.onPublish}
      onRetryEmail={vi.fn()}
      openCourses={[]}
      today={TODAY}
    />,
  );
}

test("every draft is a to-do on the overview, with its date, a way to open it and to publish it", async () => {
  const onPublish = publishing();
  using _view = await renderOverview({ drafts: [CHRISTMAS, NEW_YEAR], onPublish });

  const todo = document.querySelector<HTMLElement>('[data-attention="drafts"]');
  expect(todo?.textContent).toContain(m.admin_overview_drafts({ count: 2 }));
  expect(todo?.querySelector("details")?.open).toBe(true);
  expect(screen.queryByText(m.admin_overview_all_good())).toBeNull();
  const christmas = within(document.querySelector<HTMLElement>('[data-draft="julpass-2026"]')!);
  expect(christmas.getByText("Julpass")).toBeTruthy();
  expect(christmas.getByText("29 december 2026")).toBeTruthy();
  expect(
    christmas.getByRole("link", { name: m.admin_overview_draft_open() }).getAttribute("href"),
  ).toBe("/admin/courses/christmas");
  expect(screen.getByRole("button", { name: m.admin_publish_many() })).toBeTruthy();

  fireEvent.click(christmas.getByRole("button", { name: m.admin_publish() }));
  fireEvent.click(await screen.findByRole("button", { name: m.admin_publish_confirm() }));
  await vi.waitFor(() => {
    expect(onPublish).toHaveBeenCalledExactlyOnceWith(["christmas"]);
  });
});

test("many drafts fold into one to-do, so they don't swamp the others", async () => {
  const drafts = Array.from({ length: 7 }, (_, index) =>
    adminCourse({
      _id: courseId(`draft-${index}`),
      slug: `pass-${index}`,
      startDate: "2026-12-29",
      status: "draft",
      weeks: 1,
    }),
  );
  using _view = await renderOverview({ drafts, onPublish: publishing() });

  const todo = document.querySelector<HTMLElement>('[data-attention="drafts"]');
  expect(todo?.querySelector("details")?.open).toBe(false);
  expect(todo?.querySelector("summary")?.textContent).toContain(
    m.admin_overview_drafts({ count: 7 }),
  );
  expect(document.querySelectorAll("[data-draft]")).toHaveLength(7);
});

test("the overview's past drafts can be deleted or copied, not published", async () => {
  const onDelete = deleting();
  using _view = await renderOverview({
    drafts: [LUCIA, CHRISTMAS],
    onDelete,
    onPublish: publishing(),
  });

  const todo = document.querySelector<HTMLElement>('[data-attention="drafts"]')!;
  expect(todo.textContent).toContain(m.admin_overview_drafts_body());
  expect(screen.queryByRole("button", { name: m.admin_publish_many() })).toBeNull();
  const lucia = document.querySelector<HTMLElement>('[data-draft="luciapass-2026"]')!;
  expect(within(lucia).getByText(m.admin_draft_past())).toBeTruthy();
  expect(within(lucia).queryByRole("button", { name: m.admin_publish() })).toBeNull();
  expect(
    within(lucia).getByRole("link", { name: m.admin_course_copy() }).getAttribute("href"),
  ).toBe("/admin/courses/new?copy=lucia");

  fireEvent.click(deleteButton(lucia, "Luciapass")!);
  fireEvent.click(await screen.findByRole("button", { name: m.admin_delete_confirm() }));
  await vi.waitFor(() => {
    expect(onDelete).toHaveBeenCalledExactlyOnceWith("lucia");
  });
});

test("with only past drafts the overview doesn't ask to publish, nor to delete a booked one", async () => {
  using _view = await renderOverview({
    counts: bookedOn("lucia", "booked"),
    drafts: [LUCIA],
    onPublish: publishing(),
  });

  const todo = document.querySelector<HTMLElement>('[data-attention="drafts"]')!;
  expect(todo.textContent).toContain(m.admin_overview_drafts_past_body());
  expect(todo.textContent).not.toContain(m.admin_overview_drafts_body());
  expect(within(todo).getByText(m.admin_draft_past_booked())).toBeTruthy();
  expect(within(todo).queryByRole("button")).toBeNull();
});
