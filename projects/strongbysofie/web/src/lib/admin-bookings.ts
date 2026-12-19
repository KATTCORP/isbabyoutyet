import type { api } from "@strongbysofie/backend/convex/_generated/api";
import type { BookingStatus, ManualPaymentMethod } from "@strongbysofie/backend/src/bookings";
import { EMAIL_MAX_ATTEMPTS } from "@strongbysofie/backend/src/emailDeliveries";
import type {
  BookingEmailKind,
  EmailDeliveryStatus,
} from "@strongbysofie/backend/src/emailDeliveries";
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

/** One email of a booking and where it stands (`AdminBooking["emails"]`). */
export type BookingEmail = AdminBooking["emails"][number];

/** An email that didn't arrive, as the overview lists it (`bookings.emailProblems`). */
export type EmailProblem = NonNullable<
  FunctionReturnType<typeof api.bookings.emailProblems>
>[number];

const intlLocale = { en: "en-GB", sv: "sv-SE" } as const satisfies Record<Locale, string>;

const statusLabels = {
  cancelled: m.admin_booking_status_cancelled,
  invoiced: m.admin_booking_status_invoiced,
  paid: m.admin_booking_status_paid,
  paying: m.admin_booking_status_paying,
  unpaid: m.admin_booking_status_unpaid,
} as const satisfies Record<BookingStatus, () => string>;

/** "Betalar nu", "Obetald", "Betald", "Avbokad", "Faktureras": see `BookingStatus`. */
export function bookingStatusLabel(status: BookingStatus) {
  return statusLabels[status]();
}

/** In the order the admin filters and counts them; legacy invoiced bookings last. */
export const BOOKING_STATUSES = [
  "paid",
  "paying",
  "unpaid",
  "cancelled",
  "invoiced",
] as const satisfies ReadonlyArray<BookingStatus>;

const methodLabels = {
  bankgiro: m.admin_payment_bankgiro,
  other: m.admin_payment_other,
  swish: m.admin_payment_swish,
} as const satisfies Record<ManualPaymentMethod, () => string>;

/** How a paid booking's money came: Swish, or what an admin picked for an invoiced one. */
export function paymentMethodLabel(method: ManualPaymentMethod) {
  return methodLabels[method]();
}

/** In the order Sofie picks from when marking an invoiced booking paid: usually bankgiro. */
export const PAYMENT_METHODS = [
  "bankgiro",
  "swish",
  "other",
] as const satisfies ReadonlyArray<ManualPaymentMethod>;

/** A stored personnummer (twelve digits) as it is written: `YYYYMMDD-NNNN`. */
export function personalNumberLabel(digits: string) {
  return digits.length === 12 ? `${digits.slice(0, 8)}-${digits.slice(8)}` : digits;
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

/** Where an email stands and how many times it has been tried, as the backend answers it. */
export type EmailStanding = {
  readonly attempts: number;
  readonly status: EmailDeliveryStatus;
};

const emailStatusLabels = {
  accepted: m.admin_sent_email_status_accepted,
  bounced: m.admin_sent_email_status_bounced,
  complained: m.admin_sent_email_status_complained,
  delivered: m.admin_sent_email_status_delivered,
  delivery_delayed: m.admin_sent_email_status_delivery_delayed,
  failed: m.admin_sent_email_status_failed,
  gave_up: () => m.admin_sent_email_status_gave_up({ max: EMAIL_MAX_ATTEMPTS }),
  logged: m.admin_sent_email_status_logged,
  rejected: m.admin_sent_email_status_rejected,
  replaced: m.admin_sent_email_status_replaced,
  retrying: (email) =>
    m.admin_sent_email_status_retrying({ attempt: email.attempts, max: EMAIL_MAX_ATTEMPTS }),
  sending: m.admin_sent_email_status_sending,
  sent: m.admin_sent_email_status_sent,
  silent: m.admin_sent_email_status_silent,
  stopped: m.admin_sent_email_status_stopped,
  suppressed: m.admin_sent_email_status_suppressed,
} as const satisfies Record<EmailDeliveryStatus, (email: EmailStanding) => string>;

/** "levererad", "försöker igen (3/12)", "studsade", …: where an email stands. */
export function emailStatusLabel(email: EmailStanding) {
  return emailStatusLabels[email.status](email);
}

/** "Bekräftelse", "Kvitto", "Notis till sofie@…": which email it was. */
export function sentEmailLabel(email: { kind: BookingEmailKind; to: string }): string {
  switch (email.kind) {
    case "confirmation": {
      return m.admin_sent_email_confirmation();
    }
    case "notification": {
      return m.admin_sent_email_notification({ to: email.to });
    }
    case "receipt": {
      return m.admin_sent_email_receipt();
    }
  }
}
