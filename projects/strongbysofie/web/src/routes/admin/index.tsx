import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { OverviewView } from "@/components/admin/overview-view";
import { draftsOf, publishCourses } from "@/lib/admin-courses";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/")({
  // The admin reads answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      bookings: swr(convexQuery(api.bookings.listAll), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
      emailProblems: swr(convexQuery(api.bookings.emailProblems), {}),
      publicCourses: swr(publicCoursesQuery, {}),
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    return handles;
  },
  component: AdminOverviewPage,
});

function AdminOverviewPage() {
  const locale = useLocale();
  const handles = Route.useLoaderData();
  const [bookings] = useQuery(convexQuery(api.bookings.listAll), handles.bookings);
  const [courses] = useQuery(convexQuery(api.courses.listAll), handles.courses);
  const [emailProblems] = useQuery(convexQuery(api.bookings.emailProblems), handles.emailProblems);
  const [seller] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const publicCourses = usePublicCourses(handles.publicCourses);
  const updateCourse = useMutation(api.courses.update);
  const dismissEmailProblem = useMutation(api.bookings.dismissEmailProblem);
  const retryEmail = useMutation(api.bookings.retryEmail);
  const allCourses = use(courses) ?? [];

  return (
    <OverviewView
      bookings={use(bookings) ?? []}
      courseCount={allCourses.length}
      drafts={draftsOf(allCourses)}
      emailProblems={use(emailProblems) ?? []}
      hasSeller={Boolean(use(seller)?.seller)}
      locale={locale}
      onDismissEmailProblem={async (id) => {
        await dismissEmailProblem({ id });
      }}
      onPublish={async (ids) => {
        await publishCourses({
          ids,
          publish: (id) => updateCourse({ id, patch: { status: "open" } }),
        });
      }}
      onRetryEmail={async (id) => {
        await retryEmail({ id });
        toast.success(m.admin_email_problem_retried());
      }}
      openCourses={publicCourses.filter((course) => course.status === "open")}
    />
  );
}
