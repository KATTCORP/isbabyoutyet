// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";

import { BloomView } from "@/components/designs/bloom/bloom-view";
import { EditorialView } from "@/components/designs/editorial/editorial-view";
import { HejView } from "@/components/designs/hej/hej-view";
import { KineticView } from "@/components/designs/kinetic/kinetic-view";
import { NestView } from "@/components/designs/nest/nest-view";
import { NoirView } from "@/components/designs/noir/noir-view";
import { PosterView } from "@/components/designs/poster/poster-view";
import { StephView } from "@/components/designs/steph/steph-view";
import { WrapsView } from "@/components/designs/wraps/wraps-view";
import { ZineView } from "@/components/designs/zine/zine-view";
import { quickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

type DesignView = ComponentType<{ courses: ReadonlyArray<PublicCourse>; locale: Locale }>;

const designs: ReadonlyArray<[string, DesignView]> = [
  ["noir", NoirView],
  ["steph", StephView],
  ["nest", NestView],
  ["wraps", WrapsView],
  ["hej", HejView],
  ["poster", PosterView],
  ["zine", ZineView],
  ["editorial", EditorialView],
  ["kinetic", KineticView],
  ["bloom", BloomView],
];

/** Renders a design under a real memory router (designs link to `/designs`). */
async function renderDesign(
  View: DesignView,
  courses: ReadonlyArray<PublicCourse>,
): Promise<Disposable> {
  const rootRoute = createRootRoute({
    component: () => <View courses={courses} locale="sv" />,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute,
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return { [Symbol.dispose]: cleanup };
}

function bookLinks(course: PublicCourse) {
  return document.querySelectorAll(`a[href="#book-${course.slug}"]`);
}

describe.each(designs)("%s design", (_name, View) => {
  it("lets you book open courses and offers the waitlist for full ones", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderDesign(View, PLACEHOLDER_COURSES);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    for (const course of PLACEHOLDER_COURSES) {
      expect(bookLinks(course).length > 0).toBe(course.status === "open");
    }
    expect(document.querySelector('a[href^="mailto:"]')).not.toBeNull();
  });

  it("lists every open course as a booking link in its quick-book list", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderDesign(View, PLACEHOLDER_COURSES);

    const list = screen.getByRole("navigation", { name: m.quick_book_label() });
    const hrefs = within(list)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    for (const course of quickBook(PLACEHOLDER_COURSES).courses) {
      expect(hrefs).toContain(`#book-${course.slug}`);
    }
  });

  it("gives every course a card a booking link can land on", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderDesign(View, PLACEHOLDER_COURSES);

    for (const course of PLACEHOLDER_COURSES) {
      expect(document.querySelector(`#book-${course.slug}`)).not.toBeNull();
    }
  });

  it("still renders with no courses (production starts empty)", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderDesign(View, []);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(document.querySelector('a[href^="#book-"]')).toBeNull();
    expect(screen.queryByRole("navigation", { name: m.quick_book_label() })).toBeNull();
  });
});
