import type { OptimisticLocalStore } from "convex/browser";
import type { FunctionReturnType } from "convex/server";
import { getFunctionName } from "convex/server";
import { api } from "@marvetta/backend/convex/_generated/api";
import { expect, test, vi } from "vitest";
import type { Mock } from "vitest";

import { showAttendance } from "@/lib/roster-optimistic";
import {
  bookingId,
  CUSTOMERS,
  sessionDetailFixture,
  SESSIONS,
  STUDIO_ID,
} from "@/test/studioFixtures";

type Detail = FunctionReturnType<typeof api.schedule.session>;

/** A local store holding two cached session rosters (and one still loading). */
type FakeStore = {
  setQuery: Mock<OptimisticLocalStore["setQuery"]>;
  store: OptimisticLocalStore;
};

function storeWith(details: Array<Detail | undefined>): FakeStore {
  const setQuery = vi.fn<OptimisticLocalStore["setQuery"]>();
  const fake: Pick<OptimisticLocalStore, "getAllQueries" | "getQuery" | "setQuery"> = {
    // SAFETY: the code under test only reads `schedule.session` entries, which these are.
    getAllQueries: vi.fn(() =>
      details.map((value, index) => ({ args: { index }, value })),
    ) as OptimisticLocalStore["getAllQueries"],
    getQuery: vi.fn(),
    setQuery,
  };
  const store: OptimisticLocalStore = fake;
  return { setQuery, store };
}

test("the attendance shows at once on every cached roster with the booking", () => {
  const women = sessionDetailFixture();
  const beginners = sessionDetailFixture(SESSIONS.beginnersToday);
  const { setQuery, store } = storeWith([women, beginners, undefined]);
  const maja = bookingId(`${SESSIONS.womenThursday._id}-${CUSTOMERS.maja._id}`);

  showAttendance(store, { bookingId: maja, status: "attended", studioId: STUDIO_ID });

  expect(setQuery).toHaveBeenCalledOnce();
  const [query, args, value] = setQuery.mock.calls[0]!;
  expect(getFunctionName(query)).toBe(getFunctionName(api.schedule.session));
  expect(args).toEqual({ index: 0 });
  // SAFETY: `showAttendance` writes `schedule.session` results.
  const statuses = (value as Detail).roster.map((entry) => entry.booking.status);
  expect(statuses).toEqual(["attended", "confirmed", "cancelled"]);
});
