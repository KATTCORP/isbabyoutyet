import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { z } from "zod";

import { AdminCourseListView } from "@/components/admin/course-list-view";
import { COURSE_FILTERS, publishCourses } from "@/lib/admin-courses";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/")({
  // Which part of the list is shown lives in the address; none is everything.
  validateSearch: z.object({ show: z.enum(COURSE_FILTERS).optional() }),
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      counts: swr(convexQuery(api.bookings.counts), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
    });
    // What has ended is listed as past: today, in Stockholm.
    return { ...handles, today: stockholmDate(Date.now()) };
  },
  head: () => ({ meta: [{ title: `${m.admin_courses_title()} · ${m.app_name()}` }] }),
  component: AdminCoursesPage,
});

function AdminCoursesPage() {
  const locale = useLocale();
  const loaded = Route.useLoaderData();
  const search = Route.useSearch();
  const [coursesThenable] = useQuery(convexQuery(api.courses.listAll), loaded.courses);
  const [countsThenable] = useQuery(convexQuery(api.bookings.counts), loaded.counts);
  const updateCourse = useMutation(api.courses.update);
  const removeCourse = useMutation(api.courses.remove);
  // `null` only for non-admins, whom the layout never shows this page.
  const courses = use(coursesThenable) ?? [];
  const counts = use(countsThenable) ?? [];

  return (
    <AdminCourseListView
      counts={new Map(counts.map((count) => [count.courseId, count]))}
      courses={courses}
      filter={search.show ?? "all"}
      locale={locale}
      onDelete={async (id) => {
        await removeCourse({ id });
      }}
      onPublish={async (ids) => {
        await publishCourses({
          ids,
          publish: (id) => updateCourse({ id, patch: { status: "open" } }),
        });
      }}
      today={loaded.today}
    />
  );
}
