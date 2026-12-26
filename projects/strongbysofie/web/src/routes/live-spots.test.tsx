// @vitest-environment jsdom
import { plainSpaces } from "@strongbysofie/backend/src/noBreak";
import { QueryClientProvider, dehydrate, hydrate, load, swr } from "@raf-query/react";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { cleanup, render, screen, within } from "@testing-library/react";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
} from "@tanstack/react-router";
import { subscribingReader } from "@workspace/convex-query";
import { makeTestConvexClient } from "@workspace/convex-query/testing";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { expect, test, vi } from "vitest";

import { AppFormProvider } from "@/components/app-form-provider";
import { publicCourseQuery } from "@/lib/bookings";
import { publicCoursesQuery } from "@/lib/public-courses";
import { makeQueryClient } from "@/lib/query-client";
import { m } from "@/paraglide/messages";
import type { RouterContext } from "@/routes/__root";
import { Route as BookRoute } from "@/routes/book/$slug";
import { Route as HomeRoute } from "@/routes/index";
import { stubJsdomWindow } from "@/test/stubJsdomWindow";

/**
 * A page from the CDN carries the places left as they were when it was
 * rendered, up to a day ago. After it loads, the page reads them live, so
 * the stale count gives way to Convex's at once: the dehydrated value is
 * only the first frame.
 */

const MAMMA = PLACEHOLDER_COURSES.find((course) => course.slug === "mammatraning-var-2027");
if (!MAMMA) {
  throw new Error("expected the spring mammaträning placeholder");
}
const STALE: PublicCourse = MAMMA;
/** Since the page was cached, Tuesdays filled up and two more booked Thursdays. */
const LIVE: PublicCourse = {
  ...MAMMA,
  sessions: MAMMA.sessions.map((session) => ({
    ...session,
    spotsLeft: session.id === "tue" ? 0 : 3,
  })),
};

/** What the cached HTML carries: the cache of a server render that read `course`. */
async function cachedRender(course: PublicCourse) {
  const server = makeTestConvexClient(async (_query, args) => ("ref" in args ? course : [course]));
  const queryClient = makeQueryClient({
    isServer: true,
    live: null,
    reader: subscribingReader(server.client),
  });
  await load(queryClient, {
    course: swr(publicCourseQuery, { ref: course.slug }),
    courses: swr(publicCoursesQuery, {}),
  });
  return dehydrate(queryClient);
}

/** A week before `MAMMA` starts. */
const BEFORE_THE_START = "2027-01-12T09:30:00.000Z";

/**
 * The browser at `now` (ISO):
 * hydrates `cached`, then renders `path` with the real route (inside the
 * root route's `AppFormProvider`) while Convex answers `live`.
 */
async function hydratedPage(opts: {
  cached: Awaited<ReturnType<typeof cachedRender>>;
  live: PublicCourse;
  now: string;
  path: string;
}) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(opts.now));
  const window = stubJsdomWindow();
  // Convex answers once the test lets it, so the first frame can be seen.
  const connected = Promise.withResolvers<void>();
  const convex = makeTestConvexClient(async (_query, args) => {
    await connected.promise;
    return "ref" in args ? opts.live : [opts.live];
  });
  const queryClient = makeQueryClient({
    isServer: false,
    live: convex.client,
    reader: subscribingReader(convex.client),
  });
  hydrate(queryClient, opts.cached);

  // The booking page's `useAction` needs a client; nothing books here, so
  // it never connects.
  const convexClient = new ConvexReactClient("https://example.invalid");
  const root = createRootRouteWithContext<RouterContext>()({
    component: () => (
      <ConvexProvider client={convexClient}>
        <QueryClientProvider client={queryClient}>
          <AppFormProvider>
            <Outlet />
          </AppFormProvider>
        </QueryClientProvider>
      </ConvexProvider>
    ),
  });
  const router = createRouter({
    context: { convexClient, queryClient },
    history: createMemoryHistory({ initialEntries: [opts.path] }),
    // The real routes under a bare root, attached as `routeTree.gen.ts` does.
    routeTree: root.addChildren([
      // @ts-expect-error — the generated tree sets `getParentRoute` the same untyped way
      HomeRoute.update({ getParentRoute: () => root, id: "/", path: "/" }),
      // @ts-expect-error — as above
      BookRoute.update({ getParentRoute: () => root, id: "/book/$slug", path: "/book/$slug" }),
    ]),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  const page: { connect: () => void } & Disposable = {
    connect: () => connected.resolve(),
    [Symbol.dispose]() {
      cleanup();
      window[Symbol.dispose]();
      vi.useRealTimers();
    },
  };
  return page;
}

test("the home page shows the cached places left, then the live ones", async () => {
  using page = await hydratedPage({
    cached: await cachedRender(STALE),
    live: LIVE,
    now: BEFORE_THE_START,
    path: "/",
  });
  const courses = () => within(document.querySelector<HTMLElement>("#courses") ?? document.body);

  expect(
    await courses().findByText(plainSpaces(m.course_spots_left({ left: 5, total: 8 }))),
  ).toBeTruthy();
  expect(courses().getByText(plainSpaces(m.course_spots_left({ left: 1, total: 8 })))).toBeTruthy();

  page.connect();

  expect(
    await courses().findByText(plainSpaces(m.course_spots_left({ left: 3, total: 8 }))),
  ).toBeTruthy();
  expect(courses().queryByText(plainSpaces(m.course_spots_left({ left: 5, total: 8 })))).toBeNull();
  expect(courses().queryByText(plainSpaces(m.course_spots_left({ left: 1, total: 8 })))).toBeNull();
});

test("the booking page turns full as soon as the live course says so", async () => {
  using page = await hydratedPage({
    cached: await cachedRender(STALE),
    live: { ...LIVE, status: "full" },
    now: BEFORE_THE_START,
    path: `/book/${STALE.slug}`,
  });

  expect(await screen.findByRole("checkbox", { name: /tisdag/i })).toBeTruthy();
  expect(screen.queryByText(m.book_full_title())).toBeNull();

  page.connect();

  expect(await screen.findByText(m.book_full_title())).toBeTruthy();
  expect(screen.queryByRole("checkbox", { name: /tisdag/i })).toBeNull();
});

/** The day after `MAMMA`'s last class (Thursday 25 February 2027), in Stockholm. */
const AFTER_THE_LAST_CLASS = "2027-02-25T23:30:00.000Z";

test("a round whose last class has passed is over, though Sofie never closed it", async () => {
  using _page = await hydratedPage({
    cached: await cachedRender(STALE),
    live: STALE,
    now: AFTER_THE_LAST_CLASS,
    path: `/book/${STALE.slug}`,
  });

  expect(await screen.findByText(m.book_closed_title())).toBeTruthy();
  expect(screen.queryByRole("checkbox", { name: /tisdag/i })).toBeNull();
});

test("the home page no longer lists a round whose last class has passed", async () => {
  using _page = await hydratedPage({
    cached: await cachedRender(STALE),
    live: STALE,
    now: AFTER_THE_LAST_CLASS,
    path: "/",
  });

  // The page without courses: booking is an email to Sofie.
  expect(await screen.findByText(m.home_hero_book())).toBeTruthy();
  expect(screen.queryByText(plainSpaces(m.course_spots_left({ left: 5, total: 8 })))).toBeNull();
});
