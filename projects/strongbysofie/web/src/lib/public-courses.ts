import { useQuery } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import type { ConvexQueryHandle } from "@workspace/convex-query";
import { use } from "react";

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
 *     return handles;
 *   },
 *   component: Page,
 * });
 *
 * function Page() {
 *   const handles = Route.useLoaderData();
 *   const courses = usePublicCourses(handles.courses);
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

/** The live public courses for a handle the route's loader returned, bookable ones first. */
export function usePublicCourses(handle: PublicCoursesHandle): ReadonlyArray<PublicCourse> {
  const [thenable] = useQuery(publicCoursesQuery, handle);
  return bookableFirst(use(thenable));
}
