import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link, useMatchRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { bookingHash } from "@/lib/booking-days";

type BookLinkProps = {
  /** For a link whose visible text doesn't name the course. */
  readonly ariaLabel: string | null;
  readonly children: ReactNode;
  readonly className: string;
  readonly course: Pick<PublicCourse, "sessions" | "slug">;
};

/**
 * Every "Boka" for an open course: a link to its booking form, so where
 * booking lives changes in one place. While the form loads the link carries
 * `data-pending` (and `aria-busy`), so it can stay pressed and turn its
 * arrow into a spinner (`PendingArrow`). With days to choose between it
 * lands on them (`#days`, `booking-days.ts`), where the form focuses the
 * first day.
 */
export function BookLink(props: BookLinkProps) {
  const matchRoute = useMatchRoute();
  const isPending =
    matchRoute({ params: { slug: props.course.slug }, pending: true, to: "/book/$slug" }) !== false;
  return (
    <Link
      aria-busy={isPending ? true : undefined}
      aria-label={props.ariaLabel ?? undefined}
      className={props.className}
      data-pending={isPending ? "" : undefined}
      hash={bookingHash(props.course)}
      params={{ slug: props.course.slug }}
      to="/book/$slug"
    >
      {props.children}
    </Link>
  );
}
