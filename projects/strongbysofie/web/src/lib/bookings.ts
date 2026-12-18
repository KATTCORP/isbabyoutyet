import { useQuery } from "@raf-query/react";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import type { BookingRejection, BookingStartResult } from "@strongbysofie/backend/src/bookingRules";
import type { BookingView } from "@strongbysofie/backend/src/bookings";
import type { CoursePrice, PublicCourse } from "@strongbysofie/backend/src/courses";
import { convexQuery } from "@workspace/convex-query";
import type { ConvexQueryHandle } from "@workspace/convex-query";
import type { FunctionArgs } from "convex/server";
import { use } from "react";

import { sessionsPerWeekLabel } from "@/lib/course-format";
import { closedOnceEnded } from "@/lib/public-courses";
import { useStockholmToday } from "@/lib/use-stockholm-today";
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

/**
 * The course as it stands today (`closedOnceEnded`), or `null` once it is a
 * draft, deleted or unknown. `renderedToday` is the day the loader read
 * (`useStockholmToday`).
 */
export function usePublicCourse(
  handle: PublicCourseHandle,
  renderedToday: string,
): PublicCourse | null {
  const [thenable] = useQuery(publicCourseQuery, handle);
  const today = useStockholmToday(renderedToday);
  const course = use(thenable);
  return course ? closedOnceEnded(course, today) : null;
}

/** What the booking form sends `bookings.start`. */
export type StartBookingArgs = FunctionArgs<typeof api.bookings.start>;

/**
 * Makes the booking and moves on to its page, answering `null`; or answers
 * why it wasn't booked (`BookingRejection`), for the form to show
 * ({@link book}). Rejects only when a call itself failed.
 */
export type OnBook = (args: StartBookingArgs) => Promise<BookingRejection | null>;

/**
 * Where a booking that was made goes: its own page.
 *
 * @internal
 */
export type BookingPageNavigation = {
  readonly params: { readonly token: string };
  readonly replace: true;
  readonly to: "/booking/$token";
};

/**
 * What `book` calls of the Convex client (the app's `useConvex()`).
 *
 * @internal
 */
export type BookingClient = {
  mutation(
    mutation: typeof api.bookings.start,
    args: StartBookingArgs,
  ): Promise<BookingStartResult>;
};

/** What booking needs: the Convex client and the router. */
export type BookingDeps = {
  readonly convex: BookingClient;
  readonly router: { readonly navigate: (to: BookingPageNavigation) => Promise<void> };
};

/**
 * The booking form's submit (`onBook`): `bookings.start` (a mutation)
 * books and starts its Swish payment (holding the place while it is
 * live), and the booking's page replaces the form at once, where the
 * payment shows live; or it answers why it didn't book
 * (`BookingRejection`), for the form to show. The page replaces
 * the form, so "back" doesn't offer to send it again. Rejects only when the
 * call itself failed.
 *
 * Only the `/book/$slug` route calls it. It lives here, not inline in the
 * route, as a test seam: the client and router come in as `deps`, so
 * `bookings.test.ts` drives its paths with fakes (`vi.mock` is banned).
 */
export async function book(
  args: StartBookingArgs,
  deps: BookingDeps,
): Promise<BookingRejection | null> {
  const started = await deps.convex.mutation(api.bookings.start, args);
  if (started.outcome === "rejected") {
    return started.rejection;
  }
  await deps.router.navigate({
    params: { token: started.booking.accessToken },
    replace: true,
    to: "/booking/$token",
  });
  return null;
}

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
