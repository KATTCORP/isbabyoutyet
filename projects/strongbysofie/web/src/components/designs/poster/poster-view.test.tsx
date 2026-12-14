// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { PosterView } from "@/components/designs/poster/poster-view";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

/** `LocaleSwitcher` navigates, so the view renders under a real memory router. */
async function renderPoster(locale: Locale) {
  overwriteGetLocale(() => locale);
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/designs/poster"] }),
    routeTree: createRootRoute({
      component: () => <PosterView courses={PLACEHOLDER_COURSES} locale={locale} />,
    }),
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return Object.assign(view, { [Symbol.dispose]: () => view.unmount() });
}

it("bills every course with its schedule, prices and booking state", async () => {
  using view = await renderPoster("sv");

  expect(view.getByRole("heading", { level: 1 }).textContent).toContain("Starkare");
  for (const course of PLACEHOLDER_COURSES) {
    expect(view.getByRole("heading", { name: course.title.sv })).toBeTruthy();
  }

  const spring = view.getByRole("article", { name: "Mammaträning vår" });
  expect(within(spring).getByText(m.design_poster_bout_main())).toBeTruthy();
  expect(within(spring).getByText("Bara mammor")).toBeTruthy();
  expect(within(spring).getByText(/^1\s650 kr$/)).toBeTruthy();
  expect(
    within(spring)
      .getByRole("link", { name: m.design_poster_book_course({ course: "Mammaträning vår" }) })
      .getAttribute("href"),
  ).toBe("#book-mammatraning-var-2027");

  const autumn = view.getByRole("article", { name: "Mammaträning höst" });
  expect(within(autumn).getByText(m.course_status_full())).toBeTruthy();
  expect(within(autumn).queryByRole("link", { name: /Boka/ })).toBeNull();
  expect(
    within(autumn).getByRole("link", { name: m.course_join_waitlist() }).getAttribute("href"),
  ).toBe("mailto:hej@strongbysofie.se");

  expect(view.getByText(m.placeholder_photos_note())).toBeTruthy();
  expect(view.container.querySelectorAll("details")).toHaveLength(4);
});

it("speaks English when the locale is en", async () => {
  using view = await renderPoster("en");

  const spring = view.getByRole("article", { name: "Postnatal training, spring" });
  expect(within(spring).getByText("Mums only")).toBeTruthy();
  expect(within(spring).getByText("SEK 1,650")).toBeTruthy();
  expect(view.getByRole("link", { name: "Book Women's muay thai, spring" })).toBeTruthy();
});
