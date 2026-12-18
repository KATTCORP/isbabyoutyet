/**
 * Places on a course's session days. A course with `spotsPerSession` takes
 * that many participants on each of its session days, counted per day; a
 * booking holds a place on every day it chose while it is being paid with
 * Swish (`requestingPayment`, `awaitingPayment`), once it is `paid`, and
 * while an invoiced (legacy) one is `reserved`; it gives them back when the
 * payment fails or runs out (`paymentFailed`, `expired`, until it is tried
 * again) or it is cancelled.
 */
import type { CourseSession, PublicCourseSession } from "../src/courses";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx } from "./_generated/server";

/** More bookings than one course will ever have; reads of a course's bookings stop here. */
export const MAX_COURSE_BOOKINGS = 1000;

/** The states whose bookings hold a place (`bookingMachine.ts`); an unpaid or cancelled booking holds none. */
const SPOT_HOLDING_STATES = ["requestingPayment", "awaitingPayment", "paid", "reserved"] as const;

/** A course's limit per session day; `null` (also for rows from before the field) is no limit. */
export function spotsPerSession(course: Pick<Doc<"courses">, "spotsPerSession">) {
  return course.spotsPerSession ?? null;
}

/** A course's bookings that hold places ({@link SPOT_HOLDING_STATES}). */
export async function spotHoldingBookings(ctx: Pick<QueryCtx, "db">, courseId: Id<"courses">) {
  const held: Array<Doc<"bookings">> = [];
  for (const kind of SPOT_HOLDING_STATES) {
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_courseId_and_state_kind", (q) =>
        q.eq("courseId", courseId).eq("state.kind", kind),
      )
      .take(MAX_COURSE_BOOKINGS);
    held.push(...bookings);
  }
  return held;
}

/** How many of `bookings` hold a place on each session day, by session id. */
export function takenBySession(bookings: ReadonlyArray<Pick<Doc<"bookings">, "sessionIds">>) {
  const taken = new Map<string, number>();
  for (const sessionId of bookings.flatMap((booking) => booking.sessionIds)) {
    taken.set(sessionId, (taken.get(sessionId) ?? 0) + 1);
  }
  return taken;
}

/**
 * How many places are taken on each session day of `course`, by session id.
 * Empty, without reading any booking, for a course with no limit.
 */
export async function spotsTakenBySession(ctx: Pick<QueryCtx, "db">, course: Doc<"courses">) {
  if (spotsPerSession(course) === null) {
    return new Map<string, number>();
  }
  return takenBySession(await spotHoldingBookings(ctx, course._id));
}

/** A course's sessions and limit, and the places taken on each (`spotsTakenBySession`). */
export type SpotsInput = {
  readonly course: Pick<Doc<"courses">, "sessions" | "spotsPerSession">;
  readonly taken: ReadonlyMap<string, number>;
};

/** Each session with the places left on it: never below zero, `null` for no limit. */
export function sessionsWithSpotsLeft(input: SpotsInput): Array<PublicCourseSession> {
  const limit = spotsPerSession(input.course);
  return input.course.sessions.map((session: CourseSession) => ({
    ...session,
    spotsLeft: limit === null ? null : Math.max(0, limit - (input.taken.get(session.id) ?? 0)),
  }));
}
