import type { AdminBooking, BookingSummary, OpenedBooking } from "@/lib/admin-bookings";
import type { AdminCourseSummary } from "@/lib/admin-courses";

/** Made-up bookings for the admin tests; nobody's. */

/** Ids as Convex types them, for fixtures that never reach a backend. */
function bookingId(id: string): AdminBooking["id"] {
  // SAFETY: a Convex id is a string with a type-level brand; these never leave the tests.
  return id as AdminBooking["id"];
}

export function courseId(id: string): BookingSummary["course"]["id"] {
  // SAFETY: a Convex id is a string with a type-level brand; these never leave the tests.
  return id as BookingSummary["course"]["id"];
}

/** An unpaid booking of Tuesdays and Thursdays, as `bookings.listForCourse` answers it. */
export function adminBooking(overrides: Partial<AdminBooking>): AdminBooking {
  return {
    amountSek: 1650,
    confirmationEmailedAt: null,
    createdAt: Date.parse("2027-01-12T09:30:00.000Z"),
    details: {
      babyAge: "4 månader",
      health: "Lite ont i axeln",
      instagramHandle: "anna.tranar",
    },
    emails: [],
    id: bookingId("booking-anna"),
    letInFree: null,
    locale: "sv",
    paidOn: null,
    participant: {
      address: { city: "", postalCode: "", street: "" },
      email: "anna@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      name: "Anna Andersson",
      personalNumber: null,
    },
    paymentMethod: null,
    receiptEmailedAt: null,
    receiptNumber: null,
    reference: "NA2222",
    sessionIds: ["tue", "thu"],
    sessionsPerWeek: 2,
    status: "booked",
    updatedAt: Date.parse("2027-01-12T09:30:00.000Z"),
    ...overrides,
  };
}

/** The same booking in a list across courses (`bookings.listAll`). */
export function bookingSummary(overrides: Partial<BookingSummary>): BookingSummary {
  return {
    amountSek: 1650,
    course: {
      deleted: false,
      id: courseId("course-mamma"),
      kind: "mammatraning",
      startDate: "2027-01-19",
      title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
      weeks: 6,
    },
    createdAt: Date.parse("2027-01-12T09:30:00.000Z"),
    id: bookingId("booking-anna"),
    paidOn: null,
    participant: {
      email: "anna@example.com",
      firstName: "Anna",
      lastName: "Andersson",
      name: "Anna Andersson",
    },
    paymentMethod: null,
    receiptNumber: null,
    reference: "NA2222",
    sessions: [
      { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
    status: "booked",
    ...overrides,
  };
}

/** The same booking on its own page (`bookings.byReference`). */
export function openedBooking(overrides: Partial<OpenedBooking>): OpenedBooking {
  const summary = bookingSummary({});
  return {
    ...adminBooking({}),
    course: summary.course,
    sessions: summary.sessions,
    ...overrides,
  };
}

/** The women's course, for a second course in a list. */
export const TJEJ_COURSE: BookingSummary["course"] = {
  deleted: false,
  id: courseId("course-tjej"),
  kind: "tjejtraning",
  startDate: "2027-01-17",
  title: { en: "Women's muay thai, spring", sv: "Tjejpasset vår" },
  weeks: 12,
};

export { bookingId };

/** A six-week round of mammaträning on Tuesdays, as the admin's course lists get it (`courses.listAll`). */
export function adminCourse(overrides: Partial<AdminCourseSummary>): AdminCourseSummary {
  return {
    _id: courseId("course-mamma"),
    kind: "mammatraning",
    prices: [
      { amountSek: 1650, sessionsPerWeek: 2 },
      { amountSek: 960, sessionsPerWeek: 1 },
    ],
    sessions: [{ endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 }],
    slug: "mammatraning-var-2027",
    spotsPerSession: 8,
    startDate: "2027-01-19",
    status: "open",
    title: { en: "Postnatal training, spring", sv: "Mammaträning vår" },
    weeks: 6,
    ...overrides,
  };
}
