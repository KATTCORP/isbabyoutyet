import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { venueProblems } from "@strongbysofie/backend/src/venues";
import type { VenueAdminError, VenueProblem } from "@strongbysofie/backend/src/venues";
import type { FunctionReturnType } from "convex/server";

import { m } from "@/paraglide/messages";

/**
 * The venue form's rules and the messages of what the venue functions
 * refuse (`venues.ts` in the backend). No React here.
 */

/** A venue as `venues.list` answers it: with how many live courses are at it. */
export type AdminVenue = NonNullable<FunctionReturnType<typeof api.venues.list>>[number];

/** What the venue form edits, as its inputs hold it. */
export type VenueFormValues = {
  address: string;
  city: string;
  name: string;
};

/** A venue's values to edit it, or an empty form for a new one. */
export function venueFormValues(venue: CourseVenue | null): VenueFormValues {
  return venue === null
    ? { address: "", city: "", name: "" }
    : { address: venue.address, city: venue.city, name: venue.name };
}

/** Each problem on the input it is about, with what to write instead. */
export const VENUE_PROBLEM_FIELDS = {
  ADDRESS_MISSING: { field: "address", message: m.admin_venue_problem_address },
  CITY_MISSING: { field: "city", message: m.admin_venue_problem_city },
  NAME_MISSING: { field: "name", message: m.admin_venue_problem_name },
} as const satisfies Record<VenueProblem, { field: keyof VenueFormValues; message: () => string }>;

/** One thing wrong with the venue form, on its input. */
export type VenueFormIssue = {
  readonly field: keyof VenueFormValues;
  readonly message: string;
};

/** Everything wrong with the form, by the backend's own `venueProblems`. Empty when it can be saved. */
export function venueFormIssues(values: VenueFormValues): ReadonlyArray<VenueFormIssue> {
  return venueProblems(values).map((problem) => ({
    field: VENUE_PROBLEM_FIELDS[problem].field,
    message: VENUE_PROBLEM_FIELDS[problem].message(),
  }));
}

/** Why a venue couldn't be deleted, in words. */
export function venueAdminErrorMessage(error: VenueAdminError) {
  switch (error.code) {
    case "VENUE_IN_USE": {
      return m.admin_venues_in_use({ count: error.courses });
    }
    case "VENUE_IS_DEFAULT": {
      return m.admin_venues_is_default();
    }
    case "VENUE_NOT_FOUND": {
      return m.admin_venue_not_found();
    }
  }
}

/**
 * Why a venue can't be deleted as it stands (the backend refuses the same):
 * courses are at it, or it is the default. `null` when it can.
 */
export function venueDeleteBlocker(venue: Pick<AdminVenue, "courses" | "isDefault">) {
  if (venue.courses > 0) {
    return m.admin_venues_in_use({ count: venue.courses });
  }
  return venue.isDefault ? m.admin_venues_is_default() : null;
}
