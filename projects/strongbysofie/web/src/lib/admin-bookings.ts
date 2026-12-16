import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { BookingStatus, Experience, PaymentMethod } from "@strongbysofie/backend/src/bookings";
import { formatPhone } from "@strongbysofie/backend/src/phone";
import type { FunctionReturnType } from "convex/server";

import { sessionDayLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * Bookings as the admin pages read them, and how they word what a booking
 * holds. Only admins ever get these values.
 */

/** One booking with everything in it, as `bookings.listForCourse` answers it. */
export type AdminBooking = NonNullable<
  FunctionReturnType<typeof api.bookings.listForCourse>
>[number];

/** One booking in a list across courses (`bookings.listAll`): no personnummer, no address. */
export type BookingSummary = NonNullable<FunctionReturnType<typeof api.bookings.listAll>>[number];

const intlLocale = { en: "en-GB", sv: "sv-SE" } as const satisfies Record<Locale, string>;

const statusLabels = {
  booked: m.admin_booking_status_booked,
  cancelled: m.admin_booking_status_cancelled,
  paid: m.admin_booking_status_paid,
} as const satisfies Record<BookingStatus, () => string>;

/** "Bokad, inte betald", "Betald", "Avbokad". */
export function bookingStatusLabel(status: BookingStatus) {
  return statusLabels[status]();
}

/** In the order the admin filters and counts them. */
export const BOOKING_STATUSES = [
  "booked",
  "paid",
  "cancelled",
] as const satisfies ReadonlyArray<BookingStatus>;

const methodLabels = {
  bankgiro: m.admin_payment_bankgiro,
  other: m.admin_payment_other,
  swish: m.admin_payment_swish,
} as const satisfies Record<PaymentMethod, () => string>;

export function paymentMethodLabel(method: PaymentMethod) {
  return methodLabels[method]();
}

/** In the order Sofie picks from: an invoice is usually paid by bankgiro. */
export const PAYMENT_METHODS = [
  "bankgiro",
  "swish",
  "other",
] as const satisfies ReadonlyArray<PaymentMethod>;

const experienceLabels = {
  experienced: m.book_experience_experienced,
  new: m.book_experience_new,
  some: m.book_experience_some,
} as const satisfies Record<Experience, () => string>;

export function experienceLabel(experience: Experience) {
  return experienceLabels[experience]();
}

/** A stored personnummer (twelve digits) as it is written: `YYYYMMDD-NNNN`. */
export function personalNumberLabel(digits: string) {
  return digits.length === 12 ? `${digits.slice(0, 8)}-${digits.slice(8)}` : digits;
}

/** A stored phone number (E.164) as people read it: `070-123 45 67`, or `+44 7700900123`. */
export function phoneLabel(phone: string) {
  return formatPhone(phone);
}

/** When something happened, as Sofie reads it: "12 jan. 2027 10:30", in Swedish time. */
export function momentLabel(instant: number, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Stockholm",
  }).format(new Date(instant));
}

/** A `YYYY-MM-DD` day as "12 januari 2027". */
export function dayLabel(isoDate: string, locale: Locale) {
  return new Intl.DateTimeFormat(intlLocale[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "Tisdagar 10:00–11:00, Torsdagar 10:00–11:00": the days of a booking in a list across courses. */
export function summaryDays(booking: BookingSummary, locale: Locale) {
  return booking.sessions
    .map((session) => sessionDayLabel(booking.course, { locale, session }))
    .join(", ");
}
