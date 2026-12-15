// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import { QuickBookList } from "@/components/quick-book-list";
import { m } from "@/paraglide/messages";

function renderList(courses: typeof PLACEHOLDER_COURSES): Disposable {
  render(<QuickBookList courses={courses} locale="sv" />);
  return { [Symbol.dispose]: cleanup };
}

test("each open course is one link to booking; the full one isn't listed", () => {
  using _list = renderList(PLACEHOLDER_COURSES);

  const links = within(screen.getByRole("navigation", { name: m.quick_book_label() }))
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

  expect(links).toEqual(
    PLACEHOLDER_COURSES.filter((course) => course.status === "open").map(
      (course) => `#book-${course.slug}`,
    ),
  );
});

test("shows nothing while no course is open", () => {
  using _list = renderList(PLACEHOLDER_COURSES.filter((course) => course.status !== "open"));

  expect(screen.queryByRole("navigation")).toBeNull();
});
