import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";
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
      calendar: swr(convexQuery(api.calendarFeed.getToken), {}),
      counts: swr(convexQuery(api.bookings.counts), {}),
      courses: swr(convexQuery(api.courses.listAll), {}),
      emailProblems: swr(convexQuery(api.bookings.emailProblems), {}),
      publicCourses: swr(publicCoursesQuery, {}),
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    // A course whose last class has passed isn't listed as open: today, in Stockholm.
    return { ...handles, today: stockholmDate(Date.now()) };
  },
  component: AdminOverviewPage,
});

function AdminOverviewPage() {
  const locale = useLocale();
  const handles = Route.useLoaderData();
  const [bookings] = useQuery(convexQuery(api.bookings.listAll), handles.bookings);
  // Live: once her calendar app fetches the address, the to-do goes by itself.
  const [calendar] = useQuery(convexQuery(api.calendarFeed.getToken), handles.calendar);
  const [counts] = useQuery(convexQuery(api.bookings.counts), handles.counts);
  const [courses] = useQuery(convexQuery(api.courses.listAll), handles.courses);
  const [emailProblems] = useQuery(convexQuery(api.bookings.emailProblems), handles.emailProblems);
  const [seller] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const publicCourses = usePublicCourses(handles.publicCourses, handles.today);
  const updateCourse = useMutation(api.courses.update);
  const removeCourse = useMutation(api.courses.remove);
  const dismissEmailProblem = useMutation(api.bookings.dismissEmailProblem);
  const retryEmail = useMutation(api.bookings.retryEmail);
  const allCourses = use(courses) ?? [];

  return (
    <OverviewView
      bookings={use(bookings) ?? []}
      calendarFetched={(use(calendar)?.visitedAt ?? null) !== null}
      counts={new Map((use(counts) ?? []).map((count) => [count.courseId, count]))}
      courseCount={allCourses.length}
      drafts={draftsOf(allCourses)}
      emailProblems={use(emailProblems) ?? []}
      hasSeller={Boolean(use(seller)?.seller)}
      locale={locale}
      onDeleteCourse={async (id) => {
        await removeCourse({ id });
      }}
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
      today={handles.today}
    />
  );
}
