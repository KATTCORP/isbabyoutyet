import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { use } from "react";

import { AdminCourseListView } from "@/components/admin/course-list-view";

export const Route = createFileRoute("/admin/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(convexQuery(api.courses.listAll), {}),
    });
    return handles;
  },
  component: AdminCoursesPage,
});

function AdminCoursesPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const handles = Route.useLoaderData();
  const [coursesThenable] = useQuery(convexQuery(api.courses.listAll), handles.courses);
  // `null` only for non-admins, whom the layout never shows this page.
  const courses = use(coursesThenable) ?? [];

  return <AdminCourseListView courses={courses} locale={locale} />;
}
