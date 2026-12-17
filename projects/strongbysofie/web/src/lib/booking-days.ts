/**
 * The booking form's day picker, as a place to land: the `id` of its
 * section, and the hash a "Boka" link adds when there are days to choose
 * between. Arriving with it, the form focuses the first day that can be
 * picked; a course with one day has it picked already, so its links don't
 * add it and the form starts at the top as usual.
 */
export const DAYS_HASH = "days";

/** The hash a "Boka" link to `course` carries: `days` when there is a day to pick, else none. */
export function bookingHash(course: { readonly sessions: ReadonlyArray<unknown> }) {
  return course.sessions.length > 1 ? DAYS_HASH : undefined;
}
