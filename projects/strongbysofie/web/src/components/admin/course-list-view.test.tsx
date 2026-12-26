// @vitest-environment jsdom
import { fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { AdminCourseListView } from "@/components/admin/course-list-view";
import type { CourseBookingCount } from "@/components/admin/course-list-view";
import { OverviewView } from "@/components/admin/overview-view";
import type { PublishCourses } from "@/components/admin/publish-course";
import type { AdminCourseSummary, CourseFilter } from "@/lib/admin-courses";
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
  ["spring", { booked: 2, paid: 3, sessions: [{ id: "tue", spotsLeft: 3 }] }],
  // Still `open`, but nobody fits on its only day.
  ["full", { booked: 0, paid: 8, sessions: [{ id: "tue", spotsLeft: 0 }] }],
]);

type ListProps = {
  courses: ReadonlyArray<AdminCourseSummary>;
  filter: CourseFilter;
  onPublish: PublishCourses;
};

async function renderList(props: ListProps) {
  return await renderWithRouter(
    <AdminCourseListView
      counts={COUNTS}
      courses={props.courses}
      filter={props.filter}
      locale="sv"
      onPublish={props.onPublish}
      today={TODAY}
    />,
  );
}

function publishing() {
  return vi.fn<PublishCourses>().mockResolvedValue(undefined);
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
  expect(spring).toContain(
    m.admin_course_round_when({ start: "19\u00A0januari\u00A02027", weeks: 6 }),
  );
  expect(spring).toContain("Tisdagar 10:00–\u206011:00");
  expect(spring).toContain(m.course_spots_left({ left: 3, total: 8 }));
  expect(spring).toContain(m.admin_course_booking_counts({ booked: 5, paid: 3 }));
  expect(row("tjejpasset-var-2027").textContent).toContain(m.course_status_full());
  // A draft has nothing booked: every place is free. A single class by its date.
  const christmas = row("julpass-2026").textContent;
  expect(christmas).toContain("29\u00A0december\u00A02026");
  expect(christmas).toContain("Tisdag\u00A029\u00A0december 10:00–\u206011:00");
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
  expect(dialog.textContent).toContain("29\u00A0december\u00A02026 · 100\u00A0kr");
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

type OverviewProps = {
  drafts: ReadonlyArray<AdminCourseSummary>;
  onPublish: PublishCourses;
};

async function renderOverview(props: OverviewProps) {
  return await renderWithRouter(
    <OverviewView
      bookings={[]}
      calendarFetched
      courseCount={props.drafts.length}
      drafts={props.drafts}
      emailProblems={[]}
      hasSeller
      locale="sv"
      onDismissEmailProblem={vi.fn()}
      onPublish={props.onPublish}
      onRetryEmail={vi.fn()}
      openCourses={[]}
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
