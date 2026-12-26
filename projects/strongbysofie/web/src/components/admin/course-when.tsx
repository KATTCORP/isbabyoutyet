import { OneLine } from "@/components/one-line";
import { courseWhenLabel } from "@/lib/admin-courses";
import type { AdminCourseSummary } from "@/lib/admin-courses";
import type { Locale } from "@/paraglide/runtime";

/** `courseWhenLabel`, breaking only between its start and its length. */
export function CourseWhen(props: { course: AdminCourseSummary; locale: Locale }) {
  const when = courseWhenLabel(props.course, props.locale);
  return <OneLine keep={when.split(" · ")} text={when} />;
}
