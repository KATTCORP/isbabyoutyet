import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { ClassCancelledEmailContext } from "@strongbysofie/backend/src/emailInputs";
import { stockholmDateTime } from "@strongbysofie/backend/src/timeZone";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";

import { TEXT_LINK } from "@/components/admin/admin-ui";
import { CourseClassesView } from "@/components/admin/course-classes-view";
import type { ClassActions } from "@/components/admin/course-classes-view";
import { classCancellationErrorMessage } from "@/lib/admin-errors";
import { classCancelledEmailQueryOf } from "@/lib/email-previews";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/courses/$courseId_/classes")({
  // Both answer `null` to non-admins, whom the layout never shows this page.
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      classes: swr(convexQuery(api.classCancellations.listForCourse), {
        courseId: opts.params.courseId,
      }),
      course: swr(convexQuery(api.courses.get), { id: opts.params.courseId }),
    });
    // When it is now, in Stockholm: a class that has started can't be cancelled.
    const loadedAt = Date.now();
    return { ...handles, loadedAt, now: stockholmDateTime(loadedAt) };
  },
  head: () => ({ meta: [{ title: `${m.admin_classes_page_title()} · ${m.app_name()}` }] }),
  component: CourseClassesPage,
});

/**
 * The cancel form's email preview: the backend's own rendering (the same as
 * `/admin/emails` shows), imported on demand so React Email stays out of
 * other pages.
 */
async function renderClassCancelledPreview(context: ClassCancelledEmailContext) {
  const previews = await import("@strongbysofie/backend/src/emailPreviews");
  return await previews.renderClassCancelledPreview(context, {
    siteUrl: siteOrigin(),
    subjectPrefix: "",
  });
}

/** The preview's query, made once: raf-query keys its renderings by it. */
const previewQuery = classCancelledEmailQueryOf(renderClassCancelledPreview);

function CourseClassesPage() {
  const locale = useLocale();
  const loaded = Route.useLoaderData();
  const [courseThenable] = useQuery(convexQuery(api.courses.get), loaded.course);
  const [classesThenable] = useQuery(
    convexQuery(api.classCancellations.listForCourse),
    loaded.classes,
  );
  const course = use(courseThenable);
  const classes = use(classesThenable);
  const cancel = useMutation(api.classCancellations.cancel);
  const retryEmail = useMutation(api.bookings.retryEmail);
  const undo = useMutation(api.classCancellations.undo);

  if (!course || !classes) {
    return (
      <section className="space-y-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_course_not_found()}</h1>
        <Link className={TEXT_LINK} to="/admin/courses">
          {m.admin_back_to_courses()}
        </Link>
      </section>
    );
  }
  const actions: ClassActions = {
    loadedAt: loaded.loadedAt,
    now: loaded.now,
    onCancel: async (args) =>
      await cancel(args).catch((error) => {
        throw new Error(classCancellationErrorMessage(error));
      }),
    onRetryEmail: async (id) => {
      await retryEmail({ id });
    },
    onUndo: async (cancellationId) => (await undo({ cancellationId })).outcome,
    previewQuery,
  };
  return <CourseClassesView actions={actions} course={course} data={classes} locale={locale} />;
}
