import { isRedirect } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { expect, test, vi } from "vitest";

import type { AppQueryClient } from "@/lib/query-client";
import { Route as BookingRoute } from "@/routes/admin/bookings/$reference";
import { Route as OldCourseBookingsRoute } from "@/routes/admin/courses/$courseId_.bookings";
import { stubQueryClientResource } from "@/test/stubQueryClient";

type LoaderOpts = { context: { queryClient: AppQueryClient }; params: { reference: string } };

// @ts-expect-error — stub loader opts are the fields this route reads
const loader: (opts: LoaderOpts) => Promise<object> = BookingRoute.options.loader;

// @ts-expect-error — the redirect reads only the course from its match
const beforeLoad: (opts: { params: { courseId: string } }) => never =
  OldCourseBookingsRoute.options.beforeLoad;

test("a booking's page loads the booking and the receipt series side by side", async () => {
  const queryFn = vi.fn<() => Promise<FunctionReturnType<typeof api.bookings.byReference>>>(
    async () => null,
  );
  await using client = stubQueryClientResource(queryFn);

  await expect(
    loader({ context: { queryClient: client.queryClient }, params: { reference: "NA2222" } }),
  ).resolves.toMatchObject({
    booking: expect.anything(),
    receiptCounters: expect.anything(),
    today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
  });
  expect(queryFn).toHaveBeenCalledTimes(2);
});

test("a course's old bookings page leads to the list filtered by it", () => {
  let thrown: Error | Response | null = null;
  try {
    beforeLoad({ params: { courseId: "course-mamma" } });
  } catch (error) {
    if (!isRedirect(error)) {
      throw error;
    }
    thrown = error;
    expect(error.options).toMatchObject({
      search: { course: "course-mamma" },
      statusCode: 301,
      to: "/admin/bookings",
    });
  }
  expect(thrown).not.toBeNull();
});
