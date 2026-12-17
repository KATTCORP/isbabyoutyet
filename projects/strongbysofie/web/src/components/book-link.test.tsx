// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { BookLink } from "@/components/book-link";
import { BUTTON, PendingArrow } from "@/components/site-ui";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

type BookingPageGate = AsyncDisposable & {
  /** Lets the booking page's loader finish. */
  readonly open: () => void;
};

/**
 * The home page with two "Boka" links, and a booking page whose loader waits
 * until the test opens it, so the navigation stays pending in between.
 */
async function renderBookLinks(): Promise<BookingPageGate> {
  const window = stubJsdomWindow();
  const gate = Promise.withResolvers<void>();
  const rootRoute = createRootRoute({ component: () => <Outlet /> });
  const homeRoute = createRoute({
    component: () => (
      <>
        {["spring", "autumn"].map((slug) => (
          <BookLink ariaLabel={slug} className={`group ${BUTTON}`} course={{ slug }} key={slug}>
            <PendingArrow />
          </BookLink>
        ))}
      </>
    ),
    getParentRoute: () => rootRoute,
    path: "/",
  });
  const bookRoute = createRoute({
    component: () => <h1>{"booking"}</h1>,
    getParentRoute: () => rootRoute,
    loader: () => gate.promise,
    path: "/book/$slug",
  });
  const router = createRouter({
    defaultPendingMs: Number.POSITIVE_INFINITY,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([homeRoute, bookRoute]),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: "spring" });
  return {
    open: () => gate.resolve(),
    async [Symbol.asyncDispose]() {
      gate.resolve();
      cleanup();
      window[Symbol.dispose]();
    },
  };
}

describe("BookLink", () => {
  it("links to the course's booking page", async () => {
    await using _view = await renderBookLinks();

    expect(screen.getByRole("link", { name: "spring" }).getAttribute("href")).toBe("/book/spring");
  });

  it("shows only the clicked link as pending while the booking page loads", async () => {
    await using view = await renderBookLinks();
    const spring = screen.getByRole("link", { name: "spring" });
    const autumn = screen.getByRole("link", { name: "autumn" });
    expect(spring.hasAttribute("data-pending")).toBe(false);

    fireEvent.click(spring);

    await waitFor(() => expect(spring.hasAttribute("data-pending")).toBe(true));
    expect(spring.getAttribute("aria-busy")).toBe("true");
    expect(autumn.hasAttribute("data-pending")).toBe(false);

    view.open();

    expect(await screen.findByRole("heading", { name: "booking" })).toBeTruthy();
  });
});
