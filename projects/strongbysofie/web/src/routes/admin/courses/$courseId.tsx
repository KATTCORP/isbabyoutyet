import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { convexQuery } from "@workspace/convex-query";
import { buttonVariants } from "@workspace/ui/components/button";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { CourseFormView } from "@/components/admin/course-form";
import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import { courseErrorMessage } from "@/lib/course-errors";
import { courseFormValues } from "@/lib/course-form";
import { localized } from "@/lib/course-format";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/$courseId")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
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
  const [countsThenable] = useQuery(convexQuery(api.bookings.counts), handles.counts);
  const [sellerThenable] = useQuery(convexQuery(api.settings.getSeller), handles.seller);
  const course = use(courseThenable);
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
  const bookingCount = (count?.booked ?? 0) + (count?.paid ?? 0);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display text-4xl uppercase sm:text-5xl">
            {localized(course.title, locale)}
          </h1>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <Link
              className={TEXT_LINK}
              params={{ courseId: id }}
              to="/admin/courses/$courseId/bookings"
            >
              {m.admin_course_booking_counts({ booked: bookingCount, paid: count?.paid ?? 0 })}
            </Link>
            <Link className={TEXT_LINK} params={{ slug: course.slug }} to="/book/$slug">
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
            onDelete={async () => {
              await removeCourse({ id })
                .then(() => router.navigate({ replace: true, to: "/admin/courses" }))
                .catch((error) => {
                  toast.error(courseErrorMessage({ error, fallback: m.admin_delete_failed() }));
                });
            }}
            title={localized(course.title, locale)}
          />
        </div>
      </div>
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
