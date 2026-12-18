/**
 * The facts of a booking or a receipt, formatted for its email: the days
 * and dates in the participant's language, the amounts, and the receipt's
 * rows. `@strongbysofie/email` lays them out and adds the copy;
 * `convex/bookingEmail.ts` sends what comes out, and the admin's email
 * preview (`emailPreviews.ts`) shows the same.
 *
 * No email carries a personnummer or the participant's address: nothing
 * here has them.
 */
import type {
  BookingConfirmationEmailInput,
  BookingNotificationEmailInput,
  ConfirmationPayment,
  EmailEnvelope,
  NotificationConfirmation,
  ReceiptEmailInput,
} from "@strongbysofie/email";
import type { BookingDetails, ParticipantContact } from "./bookings";
import { bookedSessions, bookingCalendarLinks } from "./calendarLinks";
import type { BookedCalendar } from "./calendarLinks";
import type { CourseKind, CourseSession, CourseVenue, Localized } from "./courses";
import type { SupportedLocale } from "./i18n";
import { formatDay, formatPrice, receiptView, sessionLines } from "./receipts";
import type { Receipt } from "./receipts";

/**
 * A new booking and its course, as `bookings.bookingEmailContext` hands
 * them over: only what the emails print, so no personnummer and no address.
 */
export type BookingEmailContext = {
  readonly booking: {
    readonly amountSek: number;
    readonly details: BookingDetails;
    readonly locale: SupportedLocale;
    readonly participant: { readonly contact: ParticipantContact; readonly name: string };
    readonly reference: string;
    readonly sessionIds: ReadonlyArray<string>;
  };
  /** The booking's own page, `<site>/booking/<token>`; the notification to admins never has it. */
  readonly bookingUrl: string;
  readonly course: {
    /** Its calendar links are `/calendar/<id>…`: by id, so they outlive renames. */
    readonly id: string;
    readonly kind: CourseKind;
    readonly sessions: ReadonlyArray<CourseSession>;
    readonly startDate: string;
    readonly title: Localized;
    readonly venue: CourseVenue;
    readonly weeks: number;
  };
  /**
   * Paid, with its receipt opened (the confirmation carries it), or
   * invoiced by hand (legacy `reserved`).
   */
  readonly payment:
    | { readonly kind: "invoiced" }
    | { readonly kind: "paid"; readonly receipt: Receipt };
};

/** A booking's facts without the link to its page or its receipt: what the admins' notification is written from. */
export type BookingNotificationContext = Omit<BookingEmailContext, "bookingUrl" | "payment">;

/** A paid booking's receipt, opened, and who it goes to. */
export type ReceiptEmailContext = {
  /** The booking's own page, `<site>/booking/<token>`. */
  readonly bookingUrl: string;
  /** The course and the days booked, for the calendar links; `null` when the course is no longer on the site. */
  readonly calendar: BookedCalendar | null;
  readonly locale: SupportedLocale;
  readonly participantName: string;
  readonly receipt: Receipt;
};

/**
 * Each chosen session day with its note, e.g. `Tisdagar 10:00–11:00 (Bara
 * mammor)`, or with its date for a single class.
 */
function chosenDays(context: BookingNotificationContext, locale: SupportedLocale) {
  const { booking, course } = context;
  const chosen = bookedSessions(course.sessions, booking.sessionIds);
  const lines = sessionLines(locale, {
    sessions: chosen,
    startDate: course.startDate,
    weeks: course.weeks,
  });
  return lines.map((line, index) => {
    const note = chosen[index]?.note;
    return note ? `${line} (${note[locale]})` : line;
  });
}

function firstName(name: string) {
  return name.split(" ")[0] ?? name;
}

/** The participant's confirmation, in the language they booked in, with its receipt once paid. */
export function confirmationEmailInput(
  context: BookingEmailContext,
  envelope: EmailEnvelope,
): BookingConfirmationEmailInput {
  const { booking, course } = context;
  const locale = booking.locale;
  const payment: ConfirmationPayment =
    context.payment.kind === "paid"
      ? { kind: "paid", receipt: receiptView(context.payment.receipt, locale) }
      : context.payment;
  return {
    amount: formatPrice(locale, booking.amountSek),
    bookingUrl: context.bookingUrl,
    calendar: bookingCalendarLinks(
      { courseRef: course.id, sessions: bookedSessions(course.sessions, booking.sessionIds) },
      { locale, siteUrl: envelope.siteUrl },
    ),
    courseKind: course.kind,
    courseTitle: course.title[locale],
    days: chosenDays(context, locale),
    firstName: firstName(booking.participant.name),
    instagramHandle: booking.details.instagramHandle,
    locale,
    payment,
    place: `${course.venue.name}, ${course.venue.address}, ${course.venue.city}`,
    reference: booking.reference,
    schedule:
      course.weeks === 1
        ? null
        : { start: formatDay(locale, course.startDate), weeks: course.weeks },
    siteUrl: envelope.siteUrl,
    subjectPrefix: envelope.subjectPrefix,
  };
}

/** The admins' notification, always in Swedish. `adminUrl` is `<SITE_URL>/admin`. */
export function notificationEmailInput(
  input: {
    readonly adminUrl: string;
    /** Where the participant's confirmation is when the notification goes; `noEmail` without one. */
    readonly confirmation: NotificationConfirmation | "noEmail";
    readonly context: BookingNotificationContext;
  },
  envelope: EmailEnvelope,
): BookingNotificationEmailInput {
  const { booking, course } = input.context;
  const details = booking.details;
  return {
    adminUrl: input.adminUrl,
    amount: formatPrice("sv", booking.amountSek),
    babyAge: details.babyAge,
    bookingLocale: booking.locale,
    contact:
      booking.participant.contact.kind === "email" && input.confirmation !== "noEmail"
        ? {
            confirmation: input.confirmation,
            email: booking.participant.contact.email,
            kind: "email",
          }
        : { kind: "none" },
    courseKind: course.kind,
    courseTitle: course.title.sv,
    days: chosenDays(input.context, "sv"),
    health: details.health,
    instagramHandle: details.instagramHandle,
    name: booking.participant.name,
    reference: booking.reference,
    singleClass: course.weeks === 1,
    siteUrl: envelope.siteUrl,
    subjectPrefix: envelope.subjectPrefix,
  };
}

/** The receipt email: `receiptView`'s rows, printed as they are. */
export function receiptEmailInput(
  context: ReceiptEmailContext,
  envelope: EmailEnvelope,
): ReceiptEmailInput {
  return {
    bookingUrl: context.bookingUrl,
    calendar:
      context.calendar === null
        ? null
        : bookingCalendarLinks(context.calendar, {
            locale: context.locale,
            siteUrl: envelope.siteUrl,
          }),
    firstName: firstName(context.participantName),
    locale: context.locale,
    receipt: receiptView(context.receipt, context.locale),
    receiptNumber: context.receipt.number,
    siteUrl: envelope.siteUrl,
    subjectPrefix: envelope.subjectPrefix,
  };
}
