import type { PublicCourse } from "@strongbysofie/backend/src/courses";

/**
 * The courses a design lists in its first screen, each one a link straight
 * to booking: someone who arrives wanting to book shouldn't have to scroll
 * to find out what she can book. Mostly read on a phone, so the list is
 * short.
 */
export type QuickBook = {
  /** The open courses to list, in the order the page has them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  /** More courses are open than the list holds: link on to the course section. */
  readonly hasMore: boolean;
};

/** As many rows as fit under a headline on a phone. */
const QUICK_BOOK_LIMIT = 3;

export function quickBook(courses: ReadonlyArray<PublicCourse>): QuickBook {
  const open = courses.filter((course) => course.status === "open");
  return { courses: open.slice(0, QUICK_BOOK_LIMIT), hasMore: open.length > QUICK_BOOK_LIMIT };
}
