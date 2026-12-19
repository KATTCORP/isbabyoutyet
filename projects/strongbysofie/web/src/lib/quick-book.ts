import type { PublicCourse } from "@strongbysofie/backend/src/courses";

/**
 * The courses a design lists in its first screen, each one a link straight
 * to booking: someone who arrives wanting to book shouldn't have to scroll
 * to find out what she can book. Mostly read on a phone, so the list is
 * short: past five rows it would cover the clip and repeat the course
 * section below. The hero grows with the card, so rows past the fold just
 * scroll.
 */
export type QuickBook = {
  /** The open courses to list, in the order the page has them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  /** More courses are open than the list holds: link on to the course section. */
  readonly hasMore: boolean;
};

/** Rows listed when more are open than fit; the link to the rest takes the sixth row's place. */
const QUICK_BOOK_LIMIT = 5;

export function quickBook(courses: ReadonlyArray<PublicCourse>): QuickBook {
  const open = courses.filter((course) => course.status === "open");
  // The "more" link is about a row tall, so it never hides just one course.
  if (open.length <= QUICK_BOOK_LIMIT + 1) {
    return { courses: open, hasMore: false };
  }
  return { courses: open.slice(0, QUICK_BOOK_LIMIT), hasMore: true };
}
