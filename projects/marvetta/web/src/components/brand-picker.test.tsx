// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { BrandPicker } from "@/components/brand-picker";
import { BRAND_KEYS, brands } from "@/lib/brands";
import type { BrandKey } from "@/lib/brands";
import { m } from "@/paraglide/messages";

/** Renders the picker under a real memory router (its options are links). */
async function renderPicker(brand: BrandKey, enabled: boolean): Promise<Disposable> {
  const rootRoute = createRootRoute({
    component: () => (
      <main>
        <h1>{m.pitch()}</h1>
        <BrandPicker brand={brand} enabled={enabled} />
      </main>
    ),
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute,
  });
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { level: 1 });
  return { [Symbol.dispose]: cleanup };
}

describe("BrandPicker", () => {
  it("is not rendered in production builds", async () => {
    using _view = await renderPicker("plum", false);

    expect(screen.queryByRole("navigation", { name: m.brand_picker_label() })).toBeNull();
    expect(document.querySelector("details")).toBeNull();
  });

  it("links to every brand by ?brand= and marks the current one", async () => {
    using _view = await renderPicker("atelier", true);

    expect(screen.getByText(m.brand_picker_current({ name: m.brand_atelier_name() }))).toBeTruthy();
    const nav = screen.getByRole("navigation", { name: m.brand_picker_label() });
    const links = [...nav.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      BRAND_KEYS.map((key) => `/?brand=${key}`),
    );
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual(
      BRAND_KEYS.map((key) => (key === "atelier" ? "true" : null)),
    );
    for (const key of BRAND_KEYS) {
      expect(nav.textContent).toContain(brands[key].rationale());
    }
  });
});
