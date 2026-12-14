import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { CourseFormView, courseFormValues } from "@/components/admin/course-form";
import { DeleteCourseButton } from "@/components/admin/delete-course-button";
import { courseErrorMessage } from "@/lib/course-errors";
import { localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/$courseId")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      course: swr(convexQuery(api.courses.get), { id: opts.params.courseId }),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_edit_course()} · ${m.app_name()}` }] }),
  component: EditCoursePage,
});

function EditCoursePage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const handles = Route.useLoaderData();
  const router = useRouter();
  const [courseThenable] = useQuery(convexQuery(api.courses.get), handles.course);
  const course = use(courseThenable);
  const updateCourse = useMutation(api.courses.update);
  const removeCourse = useMutation(api.courses.remove);

  if (!course) {
    return (
      <section className="space-y-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_course_not_found()}</h1>
        <Link className="font-semibold text-primary underline underline-offset-4" to="/admin">
          {m.admin_back_to_courses()}
        </Link>
      </section>
    );
  }
  const id: Id<"courses"> = course._id;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-5xl uppercase">{localized(course.title, locale)}</h1>
        <DeleteCourseButton
          onDelete={async () => {
            await removeCourse({ id })
              .then(() => router.navigate({ replace: true, to: "/admin" }))
              .catch((error) => {
                toast.error(courseErrorMessage({ error, fallback: m.admin_delete_failed() }));
              });
          }}
          title={localized(course.title, locale)}
        />
      </div>
      <CourseFormView
        defaultValues={courseFormValues(course)}
        // A fresh form for each course, so its values never carry over.
        key={id}
        onSave={async (fields) => {
          await updateCourse({ id, patch: fields }).catch((error) => {
            throw new Error(courseErrorMessage({ error, fallback: m.admin_save_failed() }));
          });
          await router.navigate({ to: "/admin" });
        }}
        submitLabel={m.admin_save_course()}
      />
    </section>
  );
}
