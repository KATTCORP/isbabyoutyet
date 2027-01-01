import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { convexQuery } from "@workspace/convex-query";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { CourseFormView } from "@/components/admin/course-form";
import { CourseSummary } from "@/components/admin/course-summary";
import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import { courseErrorMessage } from "@/lib/course-errors";
import { courseFormValues } from "@/lib/course-form";
import { localized } from "@/lib/course-format";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/$courseId")({
  // Never fetched ahead: it holds what participants wrote about their health, and
  // links are preloaded when merely in view. Its data waits for the page to be opened.
  preload: false,
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      // Every booking of the course, health and injuries too: for who is coming.
      bookings: swr(convexQuery(api.bookings.listForCourse), { courseId: opts.params.courseId }),
      counts: swr(convexQuery(api.bookings.counts), {}),
      course: swr(convexQuery(api.courses.get), { id: opts.params.courseId }),
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    return handles;
  },
  head: () => ({
    meta: [{ title: `${m.admin_edit_course()} · ${m.app_name()}` }],
  }),
  component: EditCoursePage,
});

function EditCoursePage() {
  const locale = useLocale();
  const handles = Route.useLoaderData();
  const router = useRouter();
  const [courseThenable] = useQuery(convexQuery(api.courses.get), handles.course);
  const [bookingsThenable] = useQuery(convexQuery(api.bookings.listForCourse), handles.bookings);
  const [countsThenable] = useQuery(convexQuery(api.bookings.counts), handles.counts);
  const [sellerThenable] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const course = use(courseThenable);
  const bookings = use(bookingsThenable) ?? [];
  const counts = use(countsThenable) ?? [];
  // The price labels say whether they include VAT, after the seller details.
  const priceVat = use(sellerThenable)?.seller?.vat ?? null;
  const updateCourse = useMutation(api.courses.update);
  const removeCourse = useMutation(api.courses.remove);

  if (!course) {
    return (
      <section className="space-y-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_course_not_found()}</h1>
        <Link className={TEXT_LINK} to="/admin/courses">
          {m.admin_back_to_courses()}
        </Link>
      </section>
    );
  }
  const id: Id<"courses"> = course._id;
  const count = counts.find((candidate) => candidate.courseId === id);
  const bookingCount = (count?.booked ?? 0) + (count?.paid ?? 0) + (count?.free ?? 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-4xl uppercase sm:text-5xl">
            {localized(course.title, locale)}
          </h1>
          <p className="text-sm">
            <Link
              className={`${TEXT_LINK} inline-flex min-h-11 items-center`}
              params={{ slug: course.slug }}
              to="/book/$slug"
            >
              {m.admin_course_public_link()}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className={buttonVariants({ variant: "secondary" })}
            search={{ copy: id }}
            to="/admin/courses/new"
          >
            {m.admin_course_copy()}
          </Link>
          <DeleteCourseButton
            draft={course.status === "draft"}
            onDelete={async () => {
              await removeCourse({ id })
                .then(() => router.navigate({ replace: true, to: "/admin/courses" }))
                .catch((error) => {
                  toast.error(courseErrorMessage({ error, fallback: m.admin_delete_failed() }));
                });
            }}
            title={localized(course.title, locale)}
            trigger={
              <Button type="button" variant="destructive">
                {m.admin_delete_course()}
              </Button>
            }
          />
        </div>
      </div>
      <CourseSummary
        bookings={bookings}
        course={course}
        locale={locale}
        spots={count?.sessions ?? []}
      />
      <h2 className="pt-4 font-display text-2xl uppercase">{m.admin_edit_course()}</h2>
      <CourseFormView
        bookingCount={bookingCount}
        defaultValues={courseFormValues(course)}
        // Edits to a saved course ask before leaving instead of keeping a draft.
        draftKey={null}
        // A fresh form for each course, so its values never carry over.
        key={id}
        locale={locale}
        onSave={async (fields) => {
          // No slug in the patch: the backend makes it from the title and start
          // year, and a published course's old address redirects to the new one.
          await updateCourse({ id, patch: fields }).catch((error) => {
            throw new Error(courseErrorMessage({ error, fallback: m.admin_save_failed() }));
          });
          await router.navigate({ to: "/admin/courses" });
        }}
        priceVat={priceVat}
        submitLabel={m.admin_save_course()}
        testData={false}
      />
    </section>
  );
}
