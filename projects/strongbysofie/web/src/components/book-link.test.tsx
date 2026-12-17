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
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { BUTTON, PendingArrow } from "@/components/site-ui";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/** Spring has two days to pick between, autumn one. */
const COURSES = ["mammatraning-var-2027", "tjejtraning-var-2027"].map((slug) => {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`expected the placeholder course ${slug}`);
  }
  return course;
});
const [SPRING, AUTUMN] = COURSES;

type BookingPageGate = AsyncDisposable & {
  /** Whether the latest navigation asks the booking form to land on the days. */
  readonly bookDays: () => boolean | undefined;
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
        {COURSES.map((course) => (
          <BookLink
            ariaLabel={course.slug}
            className={`group ${BUTTON}`}
            course={course}
            key={course.slug}
          >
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
  await screen.findByRole("link", { name: SPRING?.slug });
  return {
    bookDays: () => router.latestLocation.state.bookDays,
    open: () => gate.resolve(),
    async [Symbol.asyncDispose]() {
      gate.resolve();
      cleanup();
      window[Symbol.dispose]();
    },
  };
}

describe("BookLink", () => {
  it("links to the course's booking page, landing on the days when there are days to pick", async () => {
    await using _view = await renderBookLinks();

    expect(screen.getByRole("link", { name: SPRING?.slug }).getAttribute("href")).toBe(
      `/book/${SPRING?.slug}`,
    );
    expect(screen.getByRole("link", { name: AUTUMN?.slug }).getAttribute("href")).toBe(
      `/book/${AUTUMN?.slug}`,
    );
  });

  it.each([
    [SPRING, true],
    [AUTUMN, false],
  ] as const)(
    "asks the form to land on the days only when there are days to pick",
    async (course, lands) => {
      await using view = await renderBookLinks();

      fireEvent.click(screen.getByRole("link", { name: course?.slug }));

      await waitFor(() => expect(view.bookDays()).toBe(lands));
      view.open();
      expect(await screen.findByRole("heading", { name: "booking" })).toBeTruthy();
    },
  );

  it("shows only the clicked link as pending while the booking page loads", async () => {
    await using view = await renderBookLinks();
    const spring = screen.getByRole("link", { name: SPRING?.slug });
    const autumn = screen.getByRole("link", { name: AUTUMN?.slug });
    expect(spring.hasAttribute("data-pending")).toBe(false);

    fireEvent.click(spring);

    await waitFor(() => expect(spring.hasAttribute("data-pending")).toBe(true));
    expect(spring.getAttribute("aria-busy")).toBe("true");
    expect(autumn.hasAttribute("data-pending")).toBe(false);

    view.open();

    expect(await screen.findByRole("heading", { name: "booking" })).toBeTruthy();
  });
});
