/**
 * The facts of a booking or a receipt, formatted for its email: the days
 * and dates in the participant's language, the amounts, the receipt's rows,
 * and how to pay. `@strongbysofie/email` lays them out and adds the copy;
 * `convex/bookingEmail.ts` sends what comes out, and the admin's email
 * preview (`emailPreviews.ts`) shows the same.
 *
 * No email carries a personnummer or the participant's address: nothing
 * here has them.
 */
import type {
  BookingConfirmationEmailInput,
  BookingNotificationEmailInput,
  ClassCancelledEmailInput,
  EmailEnvelope,
  NotificationConfirmation,
  ReceiptEmailInput,
} from "@strongbysofie/email";
import type { BookingDetails } from "./bookings";
import { bookedSessions, bookingCalendarLinks } from "./calendarLinks";
import type { BookedCalendar } from "./calendarLinks";
import { classDates } from "./courses";
import type { CancelledClass, CourseKind, CourseSession, CourseVenue, Localized } from "./courses";
import type { SupportedLocale } from "./i18n";
import { paymentInstructions } from "./payment";
import type { SellerPayment } from "./payment";
import { formatDay, formatPrice, formatWeekdayDate, receiptView, sessionLines } from "./receipts";
import type { Receipt } from "./receipts";
import { stockholmDate } from "./timeZone";

/**
 * A new booking and its course, as `bookings.bookingEmailContext` hands
 * them over: only what the emails print, so no personnummer and no address.
 */
export type BookingEmailContext = {
  readonly booking: {
    readonly amountSek: number;
    /** When it was made (ms): the payment term counts from that day. */
    readonly createdAt: number;
    readonly details: BookingDetails;
    readonly locale: SupportedLocale;
    readonly participant: { readonly email: string; readonly name: string };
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
  /** The seller's payment details; `null` when no seller details are saved. */
  readonly payment: SellerPayment | null;
};

/** A booking's facts without the link to its page: what the admins' notification is written from. */
export type BookingNotificationContext = Omit<BookingEmailContext, "bookingUrl">;

/** A paid booking's receipt, opened, and who it goes to. */
export type ReceiptEmailContext = {
  /** The booking's own page, `<site>/booking/<token>`. */
  readonly bookingUrl: string;
  /** The course and the days booked, for the calendar links; `null` when the course is no longer on the site. */
  readonly calendar: BookedCalendar | null;
  readonly locale: SupportedLocale;
  readonly participant: { readonly email: string; readonly name: string };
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

/** The participant's confirmation, in the language they booked in. */
export function confirmationEmailInput(
  context: BookingEmailContext,
  envelope: EmailEnvelope,
): BookingConfirmationEmailInput {
  const { booking, course } = context;
  const locale = booking.locale;
  const payment = paymentInstructions({
    amountSek: booking.amountSek,
    bookedOn: stockholmDate(booking.createdAt),
    payment: context.payment,
    reference: booking.reference,
  });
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
    payment:
      payment === null
        ? null
        : {
            amount: formatPrice(locale, payment.amountSek),
            bankgiro: payment.bankgiro,
            dueDate: formatDay(locale, payment.dueDate),
            reference: payment.reference,
            swish: payment.swish,
          },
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
    /** Where the participant's confirmation is when the notification goes. */
    readonly confirmation: NotificationConfirmation;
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
    confirmation: input.confirmation,
    courseKind: course.kind,
    courseTitle: course.title.sv,
    days: chosenDays(input.context, "sv"),
    email: booking.participant.email,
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
    firstName: firstName(context.participant.name),
    locale: context.locale,
    receipt: receiptView(context.receipt, context.locale),
    receiptNumber: context.receipt.number,
    siteUrl: envelope.siteUrl,
    subjectPrefix: envelope.subjectPrefix,
  };
}

/**
 * A cancelled class and the booking on it, as `classCancellations.emailContext`
 * hands them over: only what the email prints.
 */
export type ClassCancelledEmailContext = {
  readonly booking: {
    readonly locale: SupportedLocale;
    readonly participant: { readonly name: string };
    readonly sessionIds: ReadonlyArray<string>;
  };
  /** The booking's own page, `<site>/booking/<token>`. */
  readonly bookingUrl: string;
  readonly cancellation: {
    /** `YYYY-MM-DD`. */
    readonly date: string;
    readonly message: string | null;
    readonly reason: string;
    readonly sessionId: string;
  };
  readonly course: {
    /** The classes of it that are cancelled (this one may be among them). */
    readonly cancelledClasses: ReadonlyArray<Pick<CancelledClass, "date" | "sessionId">>;
    readonly sessions: ReadonlyArray<CourseSession>;
    readonly startDate: string;
    readonly title: Localized;
    readonly venue: CourseVenue;
    readonly weeks: number;
  };
  /** `YYYY-MM-DD` in Stockholm, when the email is written: what is still to come. */
  readonly today: string;
};

/** The news that a class is cancelled, in the language the participant booked in. */
export function classCancelledEmailInput(
  context: ClassCancelledEmailContext,
  envelope: EmailEnvelope,
): ClassCancelledEmailInput {
  const { booking, cancellation, course } = context;
  const locale = booking.locale;
  // What the booking still has to come besides this class: the rest of its days' classes,
  // not past, not cancelled.
  const classesLeft = bookedSessions(course.sessions, booking.sessionIds).flatMap((session) =>
    classDates({
      startDate: course.startDate,
      weekday: session.weekday,
      weeks: course.weeks,
    }).filter(
      (date) =>
        date >= context.today &&
        !(session.id === cancellation.sessionId && date === cancellation.date) &&
        !course.cancelledClasses.some((cls) => cls.sessionId === session.id && cls.date === date),
    ),
  );
  // The class's day: its times (none for a day the course no longer has).
  const time = course.sessions
    .filter((session) => session.id === cancellation.sessionId)
    .map((session) => `${session.startTime}–${session.endTime}`)
    .join("");
  return {
    bookingUrl: context.bookingUrl,
    courseTitle: course.title[locale],
    day: formatWeekdayDate(locale, cancellation.date),
    firstName: firstName(booking.participant.name),
    locale,
    message: cancellation.message,
    // Only when something really goes ahead.
    otherClasses: classesLeft.length > 0,
    place: `${course.venue.name}, ${course.venue.address}, ${course.venue.city}`,
    reason: cancellation.reason,
    siteUrl: envelope.siteUrl,
    subjectPrefix: envelope.subjectPrefix,
    time,
  };
}
