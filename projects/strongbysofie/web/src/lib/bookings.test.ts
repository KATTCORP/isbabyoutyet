import type { BookingRejection, BookingStartResult } from "@strongbysofie/backend/src/bookingRules";
import type { BookingConfirmation } from "@strongbysofie/backend/src/bookings";
import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test, vi } from "vitest";
import type { Mock } from "vitest";

import { book } from "@/lib/bookings";
import type {
  BookingClient,
  BookingDeps,
  BookingPageNavigation,
  StartBookingArgs,
} from "@/lib/bookings";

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
  participant: { contact: { email: "anna@example.com", kind: "email" }, name: "Anna Andersson" },
  reference: "K7QXMP",
  sessions: COURSE.sessions.slice(0, 1),
  sessionsPerWeek: 1,
  status: "paying",
};

/** What the form sends; `book` only hands it on. */
const ARGS: StartBookingArgs = {
  acceptedResponsibility: true,
  acceptedTerms: true,
  courseId: COURSE.id,
  details: { babyAge: null, health: "", instagramHandle: null },
  locale: "sv",
  participant: {
    address: { city: "Malmö", postalCode: "21134", street: "Hemliga gatan 7" },
    contact: { email: "anna@example.com", kind: "email" },
    firstName: "Anna",
    lastName: "Andersson",
    personalNumber: "18900101-9802",
  },
  sessionIds: ["tue"],
};

/** `book`'s deps, and the spies in them. */
type Deps = {
  readonly bookingDeps: BookingDeps;
  readonly mutation: Mock<BookingClient["mutation"]>;
  readonly navigate: Mock<(to: BookingPageNavigation) => Promise<void>>;
};

/** A Convex client whose `bookings.start` answers `started`, and the router's `navigate` spy. */
function deps(started: BookingStartResult): Deps {
  const mutation = vi.fn<BookingClient["mutation"]>(async () => started);
  const navigate = vi.fn<(to: BookingPageNavigation) => Promise<void>>(async () => {});
  const bookingDeps: BookingDeps = { convex: { mutation }, router: { navigate } };
  return { bookingDeps, mutation, navigate };
}

test("booked: the booking's page replaces the form at once, where the Swish payment shows live", async () => {
  const { bookingDeps, mutation, navigate } = deps({ booking: BOOKING, outcome: "booked" });

  expect(await book(ARGS, bookingDeps)).toBeNull();
  expect(mutation).toHaveBeenCalledOnce();
  expect(navigate).toHaveBeenCalledWith({
    params: { token: BOOKING.accessToken },
    replace: true,
    to: "/booking/$token",
  });
});

test("a rejection from bookings.start stays on the form, for it to show", async () => {
  const rejection: BookingRejection = {
    code: "BOOKING_REJECTED",
    fullSessionIds: ["tue"],
    problems: ["SESSION_FULL"],
  };
  const { bookingDeps, navigate } = deps({ outcome: "rejected", rejection });

  expect(await book(ARGS, bookingDeps)).toBe(rejection);
  expect(navigate).not.toHaveBeenCalled();
});
