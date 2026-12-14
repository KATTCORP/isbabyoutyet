import { createFileRoute, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { useMutation } from "convex/react";

import { CourseFormView, courseFormValues } from "@/components/admin/course-form";
import { courseErrorMessage } from "@/lib/course-errors";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/new")({
  head: () => ({ meta: [{ title: `${m.admin_new_course()} · ${m.app_name()}` }] }),
  component: NewCoursePage,
});

function NewCoursePage() {
  Route.useRouteContext({ select: (context) => context.locale });
  const router = useRouter();
  const createCourse = useMutation(api.courses.create);

  return (
    <section className="space-y-6">
      <h1 className="font-display text-5xl uppercase">{m.admin_new_course()}</h1>
      <CourseFormView
        defaultValues={courseFormValues(null)}
        onSave={async (course) => {
          await createCourse({ course }).catch((error) => {
            throw new Error(courseErrorMessage({ error, fallback: m.admin_save_failed() }));
          });
          await router.navigate({ to: "/admin" });
        }}
        submitLabel={m.admin_create_course()}
      />
    </section>
  );
}
