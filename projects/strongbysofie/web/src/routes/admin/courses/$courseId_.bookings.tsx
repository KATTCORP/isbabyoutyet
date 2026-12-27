import { createFileRoute, redirect } from "@tanstack/react-router";

/** A course's bookings are the list of bookings, filtered; old bookmarks land there. */
export const Route = createFileRoute("/admin/courses/$courseId_/bookings")({
  // Synchronous: nothing to wait for before redirecting.
  beforeLoad: (opts) => {
    throw redirect({
      replace: true,
      search: { course: opts.params.courseId },
      statusCode: 301,
      to: "/admin/bookings",
    });
  },
});
