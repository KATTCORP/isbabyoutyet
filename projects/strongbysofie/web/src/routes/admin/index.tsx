import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";

import { OverviewView } from "@/components/admin/overview-view";
import { draftsOf, publishCourses } from "@/lib/admin-courses";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";

export const Route = createFileRoute("/admin/")({
  // The admin reads answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      bookings: swr(convexQuery(api.bookings.listAll), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
      publicCourses: swr(publicCoursesQuery, {}),
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    return handles;
  },
  component: AdminOverviewPage,
});

function AdminOverviewPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const handles = Route.useLoaderData();
  const [bookings] = useQuery(convexQuery(api.bookings.listAll), handles.bookings);
  const [courses] = useQuery(convexQuery(api.courses.listAll), handles.courses);
  const [seller] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const publicCourses = usePublicCourses(handles.publicCourses);
  const updateCourse = useMutation(api.courses.update);
  const allCourses = use(courses) ?? [];

  return (
    <OverviewView
      bookings={use(bookings) ?? []}
      courseCount={allCourses.length}
      drafts={draftsOf(allCourses)}
      hasSeller={Boolean(use(seller)?.seller)}
      locale={locale}
      onPublish={async (ids) => {
        await publishCourses({
          ids,
          publish: (id) => updateCourse({ id, patch: { status: "open" } }),
        });
      }}
      openCourses={publicCourses.filter((course) => course.status === "open")}
    />
  );
}
