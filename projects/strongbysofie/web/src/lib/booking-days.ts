/**
 * Landing on the booking form's day picker. A "Boka" link (`BookLink`) for a
 * course with days to choose between carries `bookDays` in its history
 * state, never in the address: the form then brings the days into view and
 * focuses the first one that can be picked. A shared or pasted
 * `/book/<slug>` has no state and starts at the top, with the course in
 * brief. A course with one day has it picked already, so its links don't
 * ask.
 */
export function hasDaysToPick(course: { readonly sessions: ReadonlyArray<unknown> }) {
  return course.sessions.length > 1;
}
