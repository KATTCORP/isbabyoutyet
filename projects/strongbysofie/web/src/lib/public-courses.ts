import { useQuery } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { hasEnded } from "@strongbysofie/backend/src/courseRules";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import type { ConvexQueryHandle } from "@workspace/convex-query";
import { use } from "react";

import { useStockholmToday } from "@/lib/use-stockholm-today";

/**
 * The courses the public pages show, from Convex (`courses.listPublic`: no
 * drafts, no deleted courses, earliest start first). This module is the one
 * seam public pages read courses through.
 *
 * A route prefetches in its loader and reads in its component:
 *
 * ```tsx
 * import { load, swr } from "@raf-query/react";
 * import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
 *
 * export const Route = createFileRoute("/")({
 *   loader: async (opts) => {
 *     const [handles] = await load(opts.context.queryClient, {
 *       courses: swr(publicCoursesQuery, {}),
 *       // …every other independent query of the page
 *     });
 *     return { ...handles, today: stockholmDate(Date.now()) };
 *   },
 *   component: Page,
 * });
 *
 * function Page() {
 *   const handles = Route.useLoaderData();
 *   const courses = usePublicCourses(handles.courses, handles.today);
 *   return <MyDesignView courses={courses} />;
 * }
 * ```
 *
 * The loader waits for the list during SSR, so the page renders with it and
 * never suspends; in the browser the entry stays live, so a course Sofie
 * edits shows up without a reload.
 */
export const publicCoursesQuery = convexQuery(api.courses.listPublic);

/** What a loader's `load` returns for {@link publicCoursesQuery}; pass it to {@link usePublicCourses}. */
export type PublicCoursesHandle = ConvexQueryHandle<typeof api.courses.listPublic>;

const STATUS_ORDER = {
  closed: 2,
  full: 1,
  open: 0,
} as const satisfies Record<PublicCourse["status"], number>;

/**
 * What a visitor can book comes first: open courses, then full ones, then
 * finished ones, each group keeping the order it arrived in (earliest start
 * first).
 *
 * @internal Exported for tests.
 */
export function bookableFirst(courses: ReadonlyArray<PublicCourse>): ReadonlyArray<PublicCourse> {
  return courses.toSorted((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

/**
 * The course as the public pages show it on `today`: once its last class
 * has passed it is `closed`, whatever its status says, so it is no longer
 * listed or bookable and its booking page says the round is over. Read from
 * the date, never stored: nobody has to close a round by hand, and
 * `bookings.start` refuses it (`COURSE_ENDED`) whatever a page shows. A
 * round that has started but not ended stays bookable, for late joiners.
 */
export function closedOnceEnded(course: PublicCourse, today: string): PublicCourse {
  return course.status !== "closed" && hasEnded({ course, today })
    ? { ...course, status: "closed" }
    : course;
}

/**
 * The live public courses for a handle the route's loader returned, bookable
 * ones first, each as it stands today (`closedOnceEnded`). `renderedToday`
 * is the day the loader read (`useStockholmToday`).
 */
export function usePublicCourses(
  handle: PublicCoursesHandle,
  renderedToday: string,
): ReadonlyArray<PublicCourse> {
  const [thenable] = useQuery(publicCoursesQuery, handle);
  const today = useStockholmToday(renderedToday);
  return bookableFirst(use(thenable).map((course) => closedOnceEnded(course, today)));
}
