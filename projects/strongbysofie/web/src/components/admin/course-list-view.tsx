import type { CourseFields } from "@strongbysofie/backend/src/courseRules";
import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { CourseStatusBadge } from "@/components/admin/course-status-badge";
import { courseKindLabel, localized } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A course as the admin list shows it. */
export type AdminCourseSummary = Pick<
  CourseFields,
  "kind" | "slug" | "startDate" | "status" | "title" | "weeks"
> & { readonly _id: string };

/**
 * Every live course, drafts included, earliest start first, each linking to
 * its editor.
 *
 * @internal Exported for tests.
 */
export function AdminCourseListView(props: {
  courses: ReadonlyArray<AdminCourseSummary>;
  locale: Locale;
}) {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-5xl uppercase">{m.admin_courses_title()}</h1>
        <Link className={buttonVariants({ size: "lg" })} to="/admin/courses/new">
          {m.admin_new_course()}
        </Link>
      </div>
      {props.courses.length === 0 ? (
        <p className="text-muted-foreground">{m.admin_courses_empty()}</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {props.courses.map((course) => (
            <li key={course._id}>
              <Link
                className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-card"
                params={{ courseId: course._id }}
                to="/admin/courses/$courseId"
              >
                <span>
                  <span className="block font-semibold">
                    {localized(course.title, props.locale)}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {m.admin_course_list_meta({
                      kind: courseKindLabel(course.kind),
                      startDate: course.startDate,
                      weeks: course.weeks,
                    })}
                  </span>
                </span>
                <CourseStatusBadge status={course.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
