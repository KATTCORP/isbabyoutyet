// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { PreviewBadge, PreviewHeadContent } from "@/components/preview-badge";
import { renderWithRouter } from "@/test/renderWithRouter";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/** A root that sets the site's title and a page under it that sets its own, as the app's routes do. */
async function renderHead(deployment: string | undefined): Promise<Disposable> {
  const jsdomWindow = stubJsdomWindow();
  const rootRoute = createRootRoute({
    component: () => (
      <>
        <PreviewHeadContent deployment={deployment} />
        <Outlet />
      </>
    ),
    head: () => ({ meta: [{ title: "Strong by Sofie" }] }),
  });
  const pageRoute = createRoute({
    component: () => null,
    getParentRoute: () => rootRoute,
    head: () => ({
      meta: [
        { title: "Boka · Strong by Sofie" },
        { content: "max-image-preview:large", name: "robots" },
      ],
    }),
    path: "/",
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([pageRoute]),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return {
    [Symbol.dispose]() {
      cleanup();
      jsdomWindow[Symbol.dispose]();
    },
  };
}

describe("PreviewBadge", () => {
  it("shows the branch and commit on a preview", async () => {
    using _view = await renderWithRouter(
      <PreviewBadge deployment="strongbysofie-preview-badge · 0123456" />,
    );
    expect(await screen.findByText("strongbysofie-preview-badge · 0123456")).toBeTruthy();
    expect(screen.getByText(/Förhandsversion/).textContent).toBe(
      "Förhandsversion strongbysofie-preview-badge · 0123456",
    );
  });

  it("shows only the label on a preview without git details", async () => {
    using _view = await renderWithRouter(<PreviewBadge deployment="" />);
    expect((await screen.findByText("Förhandsversion")).textContent).toBe("Förhandsversion");
  });

  it("renders nothing anywhere else", async () => {
    using view = await renderWithRouter(<PreviewBadge deployment={undefined} />);
    expect(view.container.textContent).toBe("");
  });
});

describe("PreviewHeadContent", () => {
  it("prefixes the page's own title on a preview", async () => {
    using _view = await renderHead("main · 0123456");
    expect(document.title).toBe("[Förhandsversion] Boka · Strong by Sofie");
    expect(document.querySelectorAll("title")).toHaveLength(1);
  });

  it("keeps every page of a preview out of search results", async () => {
    using _view = await renderHead("preview/strongbysofie · 0123456");
    // Beside the page's own tag, which allows nothing `noindex` forbids:
    // crawlers follow the strictest of them.
    expect(
      [...document.querySelectorAll('meta[name="robots"]')].map((tag) =>
        tag.getAttribute("content"),
      ),
    ).toEqual(["max-image-preview:large", "noindex, nofollow"]);
  });

  it("keeps the title as it is anywhere else", async () => {
    using _view = await renderHead(undefined);
    expect(document.title).toBe("Boka · Strong by Sofie");
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
      "max-image-preview:large",
    );
  });
});
