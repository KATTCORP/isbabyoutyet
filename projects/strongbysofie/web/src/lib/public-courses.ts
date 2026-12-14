import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

/** What a public page's loader hands its component. */
export type PublicCoursesData = {
  courses: ReadonlyArray<PublicCourse>;
};

/**
 * The courses the public pages show. Every page's route loader calls this,
 * so switching from placeholders to Convex happens here.
 */
export function loadPublicCourses(): PublicCoursesData {
  return { courses: PLACEHOLDER_COURSES };
}
