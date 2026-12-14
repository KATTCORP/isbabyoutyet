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

import { KineticView } from "@/components/designs/kinetic/kinetic-view";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/** `LocaleSwitcher` navigates, so the view renders under a real memory router. */
async function renderKinetic(locale: Locale) {
  overwriteGetLocale(() => locale);
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/designs/kinetic"] }),
    routeTree: createRootRoute({
      component: () => <KineticView courses={PLACEHOLDER_COURSES} locale={locale} />,
    }),
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return Object.assign(view, { [Symbol.dispose]: () => view.unmount() });
}

it("frames the page as rounds and bills every course", async () => {
  using _window = stubJsdomWindow();
  using view = await renderKinetic("sv");

  expect(view.getByRole("heading", { level: 1 }).textContent).toBe(m.hero_title());
  for (const [index, title] of [
    m.training_title(),
    m.nav_courses(),
    m.design_kinetic_round_venue(),
    m.nav_about(),
    m.nav_faq(),
  ].entries()) {
    expect(
      view.getByRole("heading", { level: 2, name: new RegExp(`Runda ${index + 1}.*${title}`) }),
    ).toBeTruthy();
  }

  for (const course of PLACEHOLDER_COURSES) {
    expect(view.getByRole("heading", { level: 3, name: course.title.sv })).toBeTruthy();
  }

  const spring = view.getByRole("article", { name: "Mammaträning vår" });
  expect(within(spring).getByText("Bara mammor")).toBeTruthy();
  expect(within(spring).getByText("tisdagar")).toBeTruthy();
  expect(within(spring).getByText(/^1\s650 kr$/)).toBeTruthy();
  expect(
    within(spring)
      .getByRole("link", { name: m.design_kinetic_book_course({ course: "Mammaträning vår" }) })
      .getAttribute("href"),
  ).toBe("#book-mammatraning-var-2027");

  const autumn = view.getByRole("article", { name: "Mammaträning höst" });
  expect(within(autumn).getAllByText(m.course_status_full()).length).toBeGreaterThan(0);
  expect(within(autumn).queryByRole("link", { name: /Boka/ })).toBeNull();
  expect(
    within(autumn).getByRole("link", { name: m.course_join_waitlist() }).getAttribute("href"),
  ).toBe("mailto:hej@strongbysofie.se");

  expect(view.getByRole("link", { name: m.hero_cta() }).getAttribute("href")).toBe("#kurser");
  expect(view.getByText(m.placeholder_photos_note())).toBeTruthy();
  expect(view.container.querySelectorAll("details")).toHaveLength(4);
});

it("shows each ticker line to screen readers once", async () => {
  using _window = stubJsdomWindow();
  using view = await renderKinetic("sv");

  const tickers = view.getAllByRole("list", { name: m.design_kinetic_ticker_label() });
  expect(tickers).toHaveLength(1);
  expect(within(tickers[0] ?? view.container).getAllByRole("listitem")).toHaveLength(6);
  // The looping copies exist for the animation but are hidden from assistive tech.
  expect(view.container.querySelectorAll(".kt-marquee__list[aria-hidden='true']")).toHaveLength(4);
});

it("speaks English when the locale is en", async () => {
  using _window = stubJsdomWindow();
  using view = await renderKinetic("en");

  const spring = view.getByRole("article", { name: "Postnatal training, spring" });
  expect(within(spring).getByText("Mums only")).toBeTruthy();
  expect(within(spring).getByText("SEK 1,650")).toBeTruthy();
  expect(view.getByRole("link", { name: "Book Women's muay thai, spring" })).toBeTruthy();
  expect(view.getByRole("heading", { level: 2, name: /Round 2.*Courses/ })).toBeTruthy();
});
