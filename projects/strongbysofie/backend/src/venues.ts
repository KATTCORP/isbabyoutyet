/**
 * Where the classes are: the venues Sofie enters once at `/admin/venues`
 * ("Platser") and every course points at. Shared by the Convex functions
 * (`convex/venues.ts`, which enforce the rules) and the admin form (which
 * checks them before saving).
 */
import type { CourseVenue } from "./courses";

/** Why a venue can't be saved. The admin form shows each on its input. */
export const VENUE_PROBLEMS = ["ADDRESS_MISSING", "CITY_MISSING", "NAME_MISSING"] as const;

export type VenueProblem = (typeof VENUE_PROBLEMS)[number];

/** What a rejected `venues.create` / `venues.update` throws, as `ConvexError` data. */
export type VenueRejection = {
  code: "VENUE_REJECTED";
  problems: Array<VenueProblem>;
};

/**
 * Why a venue can't be deleted or changed, as `ConvexError` data:
 * `VENUE_IN_USE` while a course (a deleted one included: its bookings and
 * their pages still show where it was) is at it, `VENUE_IS_DEFAULT` for
 * the default (make another one the default first), `VENUE_NOT_FOUND` for
 * an id that is no venue's.
 */
export type VenueAdminError =
  | { code: "VENUE_IN_USE"; courses: number }
  | { code: "VENUE_IS_DEFAULT" }
  | { code: "VENUE_NOT_FOUND" };

/** The longest name, address or city a venue may have. */
export const VENUE_TEXT_MAX = 100;

/** `venue` with its texts trimmed: what is stored. */
export function trimmedVenue(venue: CourseVenue): CourseVenue {
  return { address: venue.address.trim(), city: venue.city.trim(), name: venue.name.trim() };
}

function invalidText(text: string) {
  const trimmed = text.trim();
  return trimmed.length === 0 || trimmed.length > VENUE_TEXT_MAX;
}

/** Every problem with `venue`, in a stable order; empty when it can be saved. */
export function venueProblems(venue: CourseVenue): ReadonlyArray<VenueProblem> {
  const problems: Array<VenueProblem> = [];
  if (invalidText(venue.address)) {
    problems.push("ADDRESS_MISSING");
  }
  if (invalidText(venue.city)) {
    problems.push("CITY_MISSING");
  }
  if (invalidText(venue.name)) {
    problems.push("NAME_MISSING");
  }
  return problems;
}

/** Whether two venues are the same place, as written (texts trimmed). */
export function sameVenue(a: CourseVenue, b: CourseVenue) {
  const left = trimmedVenue(a);
  const right = trimmedVenue(b);
  return left.name === right.name && left.address === right.address && left.city === right.city;
}
