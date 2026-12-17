import { useQuery } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { BookingView } from "@strongbysofie/backend/src/bookings";
import type { CoursePrice, PublicCourse } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import type { ConvexQueryHandle } from "@workspace/convex-query";
import type { FunctionArgs } from "convex/server";
import { use } from "react";

import { sessionsPerWeekLabel } from "@/lib/course-format";
import type { Locale } from "@/paraglide/runtime";

/**
 * The booking pages' reads. Like `public-courses.ts`, the route
 * prefetches it in its loader and reads it with the hook; in the browser the
 * entry stays live, so the places left on each day count down by themselves
 * while the form is open.
 */

/** `courses.getPublicByRef`: the course a `/book/$slug` page books, by id or slug. */
export const publicCourseQuery = convexQuery(api.courses.getPublicByRef);

export type PublicCourseHandle = ConvexQueryHandle<typeof api.courses.getPublicByRef>;

/** The course, or `null` once it is a draft, deleted or unknown. */
export function usePublicCourse(handle: PublicCourseHandle): PublicCourse | null {
  const [thenable] = useQuery(publicCourseQuery, handle);
  return use(thenable);
}

/** What the booking form sends `bookings.start`. */
export type StartBookingArgs = FunctionArgs<typeof api.bookings.start>;

/** The course's price for booking `count` session days a week, if it has one. */
export function priceForSessions(prices: ReadonlyArray<CoursePrice>, count: number) {
  return prices.find((price) => price.sessionsPerWeek === count) ?? null;
}

/** "1 gång i veckan eller 2 gånger i veckan": every count the course can be booked for. */
export function bookableCountsLabel(prices: ReadonlyArray<CoursePrice>, locale: Locale) {
  const labels = prices
    .map((price) => price.sessionsPerWeek)
    .toSorted((a, b) => a - b)
    .map((count) => sessionsPerWeekLabel(count));
  return new Intl.ListFormat(locale, { type: "disjunction" }).format(labels);
}

/** `bookings.byToken`: the booking a `/booking/$token` page shows, live. */
export const bookingByTokenQuery = convexQuery(api.bookings.byToken);

export type BookingByTokenHandle = ConvexQueryHandle<typeof api.bookings.byToken>;

/** The booking, or `null` when the token is nobody's. */
export function useBookingByToken(handle: BookingByTokenHandle): BookingView | null {
  const [thenable] = useQuery(bookingByTokenQuery, handle);
  return use(thenable);
}
