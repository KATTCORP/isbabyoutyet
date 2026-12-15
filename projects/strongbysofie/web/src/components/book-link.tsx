import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

type BookLinkProps = {
  /** For a link whose visible text doesn't name the course. */
  readonly ariaLabel: string | null;
  readonly children: ReactNode;
  readonly className: string;
  readonly course: Pick<PublicCourse, "slug">;
};

/**
 * The "Boka" link every design and the home page use for an open course, so
 * where booking lives changes in one place.
 */
export function BookLink(props: BookLinkProps) {
  return (
    <a
      aria-label={props.ariaLabel ?? undefined}
      className={props.className}
      href={`#book-${props.course.slug}`}
    >
      {props.children}
    </a>
  );
}
