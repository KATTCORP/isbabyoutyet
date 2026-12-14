// @vitest-environment jsdom
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EditorialView } from "@/components/designs/editorial/editorial-view";
import { CONTACT_EMAIL } from "@/lib/site";
import { overwriteGetLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/** The header's `LocaleSwitcher` navigates, so render under a real memory router. */
async function renderEditorial(locale: Locale) {
  overwriteGetLocale(() => locale);
  const jsdomWindow = stubJsdomWindow();
  const rootRoute = createRootRoute({
    component: () => <EditorialView courses={PLACEHOLDER_COURSES} locale={locale} />,
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/designs/editorial"] }),
    routeTree: rootRoute,
  });
  await router.load();
  const view = render(<RouterProvider router={router} />);
  return {
    [Symbol.asyncDispose]: async () => {
      view.unmount();
      jsdomWindow[Symbol.dispose]();
    },
  } satisfies AsyncDisposable;
}

describe("EditorialView", () => {
  it("lays out every course as a feature with its status and call to action", async () => {
    await using _view = await renderEditorial("sv");

    expect(screen.getByRole("heading", { level: 1, name: "Starkare tillsammans" })).toBeTruthy();
    for (const title of ["Mammaträning vår", "Tjejpasset vår", "Mammaträning höst"]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeTruthy();
    }

    const open = screen.getByRole("article", { name: "Tjejpasset vår" });
    expect(
      within(open).getByRole("link", { name: "Boka Tjejpasset vår" }).getAttribute("href"),
    ).toBe("#book-tjejtraning-var-2027");

    const full = screen.getByRole("article", { name: "Mammaträning höst" });
    expect(within(full).getAllByText("Fullbokad").length).toBeGreaterThan(0);
    expect(within(full).queryByRole("link", { name: /^Boka/ })).toBeNull();
    expect(
      within(full).getByRole("link", { name: "Hör av dig om plats" }).getAttribute("href"),
    ).toBe(`mailto:${CONTACT_EMAIL}`);
  });

  it("shows schedules, prices and the cover sticker in the visitor's locale", async () => {
    await using _view = await renderEditorial("en");

    const mamma = screen.getByRole("article", { name: "Postnatal training, spring" });
    expect(within(mamma).getByText("Mums only")).toBeTruthy();
    expect(within(mamma).getByText("SEK 1,650")).toBeTruthy();
    // The cover sticker teases the cheapest open course.
    expect(screen.getByText("From").parentElement?.textContent).toContain("SEK 960");
    expect(screen.getByText("Photos are temporary placeholders.")).toBeTruthy();
    expect(screen.getAllByRole("group")).toHaveLength(4);
  });
});
