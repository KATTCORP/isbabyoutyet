// @vitest-environment jsdom
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { cleanup, render, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";

import { useSmoothScrollAfterMount } from "@/lib/use-smooth-scroll-after-mount";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

const isSmooth = () => document.documentElement.classList.contains("smooth-scroll");

it("scrolls smoothly to a place on the page, and at once to one on another page", async () => {
  using jsdomWindow = stubJsdomWindow();
  const scrolls: Array<string> = [];
  jsdomWindow.scrollIntoView.mockImplementation(() => {
    scrolls.push(isSmooth() ? "smooth" : "at once");
  });
  const rootRoute = createRootRoute({
    component: function Root() {
      useSmoothScrollAfterMount();
      return <Outlet />;
    },
  });
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: ["/"] }),
    routeTree: rootRoute.addChildren([
      createRoute({
        component: () => <p id="here" />,
        getParentRoute: () => rootRoute,
        path: "/",
      }),
      createRoute({
        component: () => <p id="there" />,
        getParentRoute: () => rootRoute,
        path: "/other",
      }),
    ]),
    scrollRestoration: true,
  });
  await router.load();
  expect(isSmooth()).toBe(false);
  const view = render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(isSmooth()).toBe(true);
  });

  await router.navigate({ href: "/#here" });
  await waitFor(() => {
    expect(scrolls).toEqual(["smooth"]);
  });

  await router.navigate({ href: "/other#there" });
  await waitFor(() => {
    expect(scrolls).toEqual(["smooth", "at once"]);
  });
  // Links within the new page are smooth again.
  expect(isSmooth()).toBe(true);

  view.unmount();
  expect(isSmooth()).toBe(false);
  cleanup();
});
