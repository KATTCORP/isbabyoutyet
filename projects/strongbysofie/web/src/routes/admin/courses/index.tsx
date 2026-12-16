import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { use } from "react";

import { AdminCourseListView } from "@/components/admin/course-list-view";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      counts: swr(convexQuery(api.bookings.counts), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_courses_title()} · ${m.app_name()}` }] }),
  component: AdminCoursesPage,
});

function AdminCoursesPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const handles = Route.useLoaderData();
  const [coursesThenable] = useQuery(convexQuery(api.courses.listAll), handles.courses);
  const [countsThenable] = useQuery(convexQuery(api.bookings.counts), handles.counts);
  // `null` only for non-admins, whom the layout never shows this page.
  const courses = use(coursesThenable) ?? [];
  const counts = use(countsThenable) ?? [];

  return (
    <AdminCourseListView
      counts={new Map(counts.map((count) => [count.courseId, count]))}
      courses={courses}
      locale={locale}
    />
  );
}
