import type { PublicCourse, PublicCourseSession } from "@strongbysofie/backend/src/courses";

import { m } from "@/paraglide/messages";

/**
 * Places left on a course's session days, as the public pages read them.
 * The backend counts `spotsLeft` per day and leaves `status` as the admin
 * set it, so a day with no place left is full even while the course is
 * still `open`.
 */

type SpotsOfDay = Pick<PublicCourseSession, "spotsLeft">;

/** No place left on this day. A day without a limit is never full. */
export function isSessionFull(session: SpotsOfDay) {
  return session.spotsLeft === 0;
}

/** Taking bookings: `open`, with a place left on at least one of its days. */
export function isBookable(course: Pick<PublicCourse, "sessions" | "status">) {
  return course.status === "open" && course.sessions.some((session) => !isSessionFull(session));
}

/** On the home page: what can be booked, and what is full (to ask about a place). */
export function isListed(course: Pick<PublicCourse, "status">) {
  return course.status === "open" || course.status === "full";
}

/** A session day's places, and how many each day of its course takes. */
export type SpotsInput = {
  readonly session: SpotsOfDay;
  readonly spotsPerSession: number | null;
};

/**
 * "6 av 12 platser kvar", "Fullbokad" for a day with none left, and `null`
 * for a course without a limit, which says nothing about places.
 */
export function spotsLabel(opts: SpotsInput) {
  const left = opts.session.spotsLeft;
  if (left === null || opts.spotsPerSession === null) {
    return null;
  }
  return left === 0
    ? m.course_status_full()
    : m.course_spots_left({ left, total: opts.spotsPerSession });
}
