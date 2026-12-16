import type { OptimisticLocalStore } from "convex/browser";
import type { FunctionArgs } from "convex/server";
import { api } from "@marvetta/backend/convex/_generated/api";

/**
 * Convex optimistic update for `roster.setAttendance`: every cached session
 * roster that holds the booking shows the new status at once, so the
 * toggle answers on tap (the gym floor has patchy signal). Convex rolls it
 * back if the mutation fails.
 */
export function showAttendance(
  store: OptimisticLocalStore,
  args: FunctionArgs<typeof api.roster.setAttendance>,
) {
  for (const cached of store.getAllQueries(api.schedule.session)) {
    const detail = cached.value;
    if (!detail || !detail.roster.some((entry) => entry.booking._id === args.bookingId)) {
      continue;
    }
    store.setQuery(api.schedule.session, cached.args, {
      ...detail,
      roster: detail.roster.map((entry) =>
        entry.booking._id === args.bookingId
          ? { ...entry, booking: { ...entry.booking, status: args.status } }
          : entry,
      ),
    });
  }
}
