import type { BookingRejection } from "@strongbysofie/backend/src/bookingRules";
import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";

import { bookingAnswer } from "@/lib/bookings";
import type { BookingPageNavigation } from "@/lib/bookings";

const COURSE = PLACEHOLDER_COURSES[0];
if (!COURSE) {
  throw new Error("expected a placeholder course");
}

const BOOKING: BookingConfirmation = {
  accessToken: "AAAAAAAAAAAAAAAAAAAAAA",
  amountSek: 960,
  course: {
    id: COURSE.id,
    kind: COURSE.kind,
    slug: COURSE.slug,
    startDate: COURSE.startDate,
    title: COURSE.title,
    venue: COURSE.venue,
    weeks: COURSE.weeks,
  },
  participant: { email: "anna@example.com", name: "Anna Andersson" },
  reference: "K7QXMP",
  sessions: COURSE.sessions.slice(0, 1),
  sessionsPerWeek: 1,
  status: "booked",
};

test("a booking moves on to its page in place of the form, which gets nothing to show", async () => {
  const navigate = vi.fn<(to: BookingPageNavigation) => Promise<void>>(async () => {});

  expect(await bookingAnswer({ booking: BOOKING, outcome: "booked" }, { navigate })).toBeNull();
  expect(navigate).toHaveBeenCalledWith({
    params: { token: BOOKING.accessToken },
    replace: true,
    to: "/booking/$token",
  });
});

test("a rejection stays on the form, for it to show", async () => {
  const navigate = vi.fn<(to: BookingPageNavigation) => Promise<void>>(async () => {});
  const rejection: BookingRejection = {
    code: "BOOKING_REJECTED",
    fullSessionIds: [],
    problems: ["EMAIL_UNDELIVERABLE"],
  };

  expect(await bookingAnswer({ outcome: "rejected", rejection }, { navigate })).toBe(rejection);
  expect(navigate).not.toHaveBeenCalled();
});
