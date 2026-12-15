import type { PublicCourse } from "@strongbysofie/backend/src/courses";

/**
 * Zine page numbers for the stamped section tabs and the contents nav. They
 * skip like a real stapled zine's would; only the order matters.
 */
export const ZINE_PAGES = {
  about: 8,
  contact: 12,
  courses: 2,
  faq: 10,
  training: 4,
} as const satisfies Record<string, number>;

/** `#id` for an in-page anchor. */
export function anchorHref(id: string) {
  return `#${id}`;
}

/** The id of a course's pinned note, so the cover can point straight at it. */
export function courseAnchorId(course: Pick<PublicCourse, "slug">) {
  return `course-${course.slug}`;
}
