// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { ZineView } from "@/components/designs/zine/zine-view";
import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/** Renders the view under a real memory router (it links to `/designs`). */
async function renderZine(locale: Locale): Promise<Disposable> {
  overwriteGetLocale(() => locale);
  const rootRoute = createRootRoute({
    component: () => <ZineView courses={PLACEHOLDER_COURSES} locale={locale} />,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute,
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return { [Symbol.dispose]: cleanup };
}

describe("ZineView", () => {
  it("shows every course, the full one without a booking link", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderZine("sv");

    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(m.hero_title());
    for (const title of ["Mammaträning vår", "Tjejpasset vår", "Mammaträning höst"]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeTruthy();
    }

    expect(screen.getAllByText(m.course_status_full()).length).toBeGreaterThan(0);
    const book = screen.getByRole("link", {
      name: m.design_zine_book_course({ course: "Mammaträning vår" }),
    });
    expect(book.getAttribute("href")).toBe("#book-mammatraning-var-2027");
    expect(
      screen.queryByRole("link", {
        name: m.design_zine_book_course({ course: "Mammaträning höst" }),
      }),
    ).toBeNull();

    const waitlist = screen.getByRole("link", {
      name: m.design_zine_waitlist_course({ course: "Mammaträning höst" }),
    });
    expect(waitlist.getAttribute("href")).toMatch(/^mailto:hej@strongbysofie\.se/);
    expect(screen.getByRole("link", { name: m.hero_cta() }).getAttribute("href")).toBe("#courses");
  });

  it("speaks English with the en locale", async () => {
    using _window = stubJsdomWindow();
    using _view = await renderZine("en");

    expect(
      screen.getByRole("heading", { level: 3, name: "Women's muay thai, spring" }),
    ).toBeTruthy();
    expect(screen.getAllByText("SEK 1,650").length).toBe(2);
    expect(screen.getByText(m.placeholder_photos_note())).toBeTruthy();
    expect(screen.getByText(m.faq_receipt_q()).closest("details")).not.toBeNull();
  });
});
