import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { sentEmailLabel } from "@/lib/admin-bookings";
import { bookingFieldErrors } from "@/lib/booking-errors";
import { m } from "@/paraglide/messages";

test("a day whose classes are all cancelled is said at the days, and its email has a name in admin", () => {
  const [course] = PLACEHOLDER_COURSES;
  expect(
    bookingFieldErrors(["SESSION_CANCELLED"], {
      course: course!,
      fullSessionIds: [],
      locale: "sv",
    }),
  ).toEqual([{ field: "sessionIds", message: m.book_problem_session_cancelled() }]);
  expect(sentEmailLabel({ kind: "class_cancelled", to: "anna@example.com" })).toBe(
    m.admin_sent_email_class_cancelled(),
  );
});
