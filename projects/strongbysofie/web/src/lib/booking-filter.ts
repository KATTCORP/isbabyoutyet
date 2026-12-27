import type { BookingStatus } from "@strongbysofie/backend/src/bookings";
import { z } from "zod";

import { BOOKING_STATUSES } from "@/lib/admin-bookings";

/** Which bookings `/admin/bookings` shows: `null` is "all". */
export type BookingFilter = {
  /** A course id. */
  readonly course: string | null;
  readonly status: BookingStatus | null;
};

/**
 * The filter as it is in the address: of the list, so a filtered one can be
 * bookmarked and linked to, and of a booking's own page, whose way back
 * leads to the list as it was.
 */
export const bookingFilterSearch = z.object({
  course: z.string().optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
});

/** What the address says, as a filter. */
export function bookingFilter(search: z.infer<typeof bookingFilterSearch>): BookingFilter {
  return { course: search.course ?? null, status: search.status ?? null };
}

/** A filter, as a link's `search`. */
export function bookingSearch(filter: BookingFilter) {
  return {
    course: filter.course ?? undefined,
    status: filter.status ?? undefined,
  } satisfies z.infer<typeof bookingFilterSearch>;
}
