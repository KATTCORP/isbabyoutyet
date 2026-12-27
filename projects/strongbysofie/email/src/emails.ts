/**
 * Each email's content, from the facts the backend hands over already
 * formatted (dates, amounts, receipt rows) and the copy in `copy.ts`.
 */
import type { EmailBlock, EmailContent, EmailEnvelope, EmailLocale, EmailRow } from "./content";
import {
  CALENDAR_COPY,
  CONFIRMATION_COPY,
  FREE_BOOKING_EMAIL_COPY,
  NOTIFICATION_COPY,
  PASSWORD_RESET_COPY,
  RECEIPT_EMAIL_COPY,
} from "./copy";
import type { PaymentWords } from "./copy";

type CourseKind = "mammatraning" | "tjejtraning";

/**
 * A booking's calendar link, as a whole URL on the site
 * (`bookingCalendarLinks` in `backend/src/calendarLinks.ts`): the `.ics`
 * file with every booked day, which every calendar app opens.
 */
export type CalendarLinks = {
  readonly ics: string;
};

/** "Lägg in dina pass i kalendern 📅": one link, the `.ics` file with every booked day. */
function calendarBlock(locale: EmailLocale, calendar: CalendarLinks): EmailBlock {
  const copy = CALENDAR_COPY[locale];
  return {
    intro: copy.intro,
    kind: "links",
    links: [{ label: copy.link, url: calendar.ics }],
  };
}

/** How to pay a booking, formatted: amount and due date as the participant reads them. */
export type PaymentDetails = PaymentWords;

/** A new booking, as the participant's confirmation says it. */
export type BookingConfirmationEmailInput = EmailEnvelope & {
  /** `1 650 kr` / `SEK 1,650`. */
  readonly amount: string;
  /** The booking's own page, `<site>/booking/<token>?lang=<its language>`. */
  readonly bookingUrl: string;
  /** The booked days in a calendar. */
  readonly calendar: CalendarLinks;
  readonly courseKind: CourseKind;
  readonly courseTitle: string;
  /** Each chosen day with its time and note, in the order chosen: `Tisdagar 10:00–11:00 (Bara mammor)`, or a single class's date. */
  readonly days: ReadonlyArray<string>;
  readonly firstName: string;
  /** Without `@`: given means Sofie adds them to the Instagram group chat. `null` when not given. */
  readonly instagramHandle: string | null;
  readonly locale: EmailLocale;
  /** How to pay; `null` when Sofie has no bankgiro or Swish saved, and says how by email. */
  readonly payment: PaymentDetails | null;
  /** `Malmö Muay Thai, Barkgatan 9, Malmö`. */
  readonly place: string;
  readonly reference: string;
  /** When a course that runs for weeks starts and for how long; `null` for a single class, named by its date. */
  readonly schedule: { readonly start: string; readonly weeks: number } | null;
  /** Under the price, as on the course pages: `Inkl. 6% moms` / `Ingen moms tillkommer`; `null` says nothing. */
  readonly vatNote: string | null;
};

/** The price, and its VAT note on the line under it when there is one. */
function amountWithVat(input: { readonly amount: string; readonly vatNote: string | null }) {
  return input.vatNote === null ? input.amount : `${input.amount}\n${input.vatNote}`;
}

function lines(...texts: ReadonlyArray<string | null>) {
  return texts.filter((text) => text !== null);
}

function paymentBlock(locale: EmailLocale, payment: PaymentDetails): EmailBlock {
  const copy = CONFIRMATION_COPY[locale].payment;
  const rows: Array<EmailRow> = [
    [copy.labels.amount, payment.amount],
    ...(payment.bankgiro === null ? [] : [[copy.labels.bankgiro, payment.bankgiro] as const]),
    ...(payment.swish === null ? [] : [[copy.labels.swish, payment.swish] as const]),
    [copy.labels.reference, payment.reference],
    [copy.labels.dueDate, payment.dueDate],
  ];
  return {
    intro: copy.intro(payment),
    kind: "callout",
    outro: payment.swish === null ? copy.outro : `${copy.swishOnBookingPage} ${copy.outro}`,
    rows,
    title: copy.title,
  };
}

/**
 * The participant's confirmation, in the language they booked in: what
 * they booked in full, how to pay (or that Sofie emails how), the
 * link to the booking's own page, the booked days for a calendar, what to bring (for tjejträning also that
 * the class is without babies) and the Instagram group chat if they gave
 * their handle.
 */
export function bookingConfirmationContent(input: BookingConfirmationEmailInput): EmailContent {
  const copy = CONFIRMATION_COPY[input.locale];
  const labels = copy.labels;
  const schedule: Array<EmailRow> =
    input.schedule === null
      ? [[input.days.length === 1 ? labels.day : labels.days, input.days.join("\n")]]
      : [
          [labels.days, input.days.join("\n")],
          [labels.start, input.schedule.start],
          [labels.weeks, copy.weeks(input.schedule.weeks)],
        ];
  const groupChat =
    input.instagramHandle === null ? null : copy.groupChatWithHandle(input.instagramHandle);
  const blocks: Array<EmailBlock> = [
    { kind: "heading", text: copy.heading },
    { kind: "paragraph", text: `${copy.greeting(input.firstName)}\n${copy.intro}` },
    {
      kind: "facts",
      rows: [
        [labels.course, input.courseTitle],
        ...schedule,
        [labels.place, input.place],
        [labels.amount, amountWithVat(input)],
        [labels.reference, input.reference],
      ],
    },
    input.payment === null
      ? { kind: "paragraph", text: copy.payLater }
      : paymentBlock(input.locale, input.payment),
    {
      intro: copy.bookingIntro,
      kind: "button",
      label: copy.bookingButton,
      url: input.bookingUrl,
    },
    calendarBlock(input.locale, input.calendar),
    ...lines(copy.bring[input.courseKind], groupChat).map((text): EmailBlock => ({
      kind: "paragraph",
      text,
    })),
    { kind: "paragraph", text: copy.signOff },
  ];
  return {
    blocks,
    locale: input.locale,
    previewText: copy.previewText(input.courseTitle),
    siteUrl: input.siteUrl,
    subject: copy.subject(input.courseTitle),
    subjectPrefix: input.subjectPrefix,
  };
}

/**
 * Where the participant's confirmation is when the admins' notification
 * goes (when it settles, or 15 minutes after booking at the latest):
 * delivered, sent (no delivery report), still on its way, or didn't arrive
 * (so they may not know how to pay).
 */
export type NotificationConfirmation = "delivered" | "pending" | "sent" | "undelivered";

/** A new booking, as the admins' notification says it: who, what, and how to reach them. */
export type BookingNotificationEmailInput = EmailEnvelope & {
  /**
   * The admin pages, `<site>/admin`, where the booking is marked paid; the last line links to its settings, where an admin turns these
   * emails off.
   */
  readonly adminUrl: string;
  readonly amount: string;
  /** `null` when not given; only asked for mammaträning. */
  readonly babyAge: string | null;
  /** The language the participant booked in, and gets their emails in. */
  readonly bookingLocale: EmailLocale;
  /** Where the participant's confirmation is when the notification goes. */
  readonly confirmation: NotificationConfirmation;
  readonly courseKind: CourseKind;
  readonly courseTitle: string;
  readonly days: ReadonlyArray<string>;
  readonly email: string;
  /** "Hälsa och skador": earlier injuries, complications, anything to know. May be empty. */
  readonly health: string;
  /** Without `@`; `null` when not given. Given means she adds them to the group chat. */
  readonly instagramHandle: string | null;
  readonly name: string;
  readonly reference: string;
  /** A single class is named by its date: one "Dag". */
  readonly singleClass: boolean;
  /** Under the amount, as in the participant's confirmation; `null` says nothing. */
  readonly vatNote: string | null;
};

function orDash(value: string | null) {
  return value === null || value.length === 0 ? "–" : value;
}

/**
 * The notification to the admins, always in Swedish: who booked what, how
 * to reach them and what they answered, in the order of the form, and a
 * link to `/admin`, where it is marked paid.
 */
export function bookingNotificationContent(input: BookingNotificationEmailInput): EmailContent {
  const copy = NOTIFICATION_COPY;
  const labels = copy.labels;
  const rows: Array<EmailRow> = [
    [labels.course, input.courseTitle],
    [input.singleClass ? labels.day : labels.days, input.days.join("\n")],
    [labels.name, input.name],
    [labels.email, input.email],
    [labels.instagram, input.instagramHandle === null ? "–" : `@${input.instagramHandle}`],
    [labels.health, orDash(input.health)],
    ...(input.courseKind === "mammatraning"
      ? [[labels.babyAge, orDash(input.babyAge)] as const]
      : []),
    [labels.language, copy.languages[input.bookingLocale]],
    [labels.amount, amountWithVat(input)],
    [labels.reference, input.reference],
  ];
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      { kind: "paragraph", text: copy.intro(input.courseTitle) },
      { kind: "paragraph", text: copy.confirmation[input.confirmation](input.email) },
      { kind: "facts", rows },
      { intro: copy.adminIntro, kind: "button", label: copy.adminButton, url: input.adminUrl },
      {
        kind: "note",
        link: { label: copy.settings.link, url: `${input.adminUrl}/settings#notifications` },
        text: copy.settings.text,
      },
    ],
    locale: "sv",
    previewText: copy.previewText(input.name),
    siteUrl: input.siteUrl,
    subject: copy.subject({ name: input.name, title: input.courseTitle }),
    subjectPrefix: input.subjectPrefix,
  };
}

/** A receipt laid out for print: `receiptView` in `backend/src/receipts.ts`. */
export type ReceiptLayout = {
  readonly heading: string;
  readonly note: string;
  readonly rows: ReadonlyArray<EmailRow>;
};

/** A paid booking's receipt email. */
export type ReceiptEmailInput = EmailEnvelope & {
  readonly bookingUrl: string;
  /** The booked days in a calendar; `null` when the course is no longer on the site. */
  readonly calendar: CalendarLinks | null;
  readonly firstName: string;
  readonly locale: EmailLocale;
  /** Printed exactly as given: every row of the receipt, in order. */
  readonly receipt: ReceiptLayout;
  /** `2027-001`, for the subject. */
  readonly receiptNumber: string;
};

/**
 * The receipt email, in the participant's language: the receipt itself,
 * every row as the backend made it from the fixed copy on the booking, the
 * link to the booking's page, and the booked days for a calendar.
 */
export function receiptContent(input: ReceiptEmailInput): EmailContent {
  const copy = RECEIPT_EMAIL_COPY[input.locale];
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      { kind: "paragraph", text: `${copy.greeting(input.firstName)}\n${copy.intro}` },
      {
        heading: input.receipt.heading,
        kind: "receipt",
        note: input.receipt.note,
        rows: input.receipt.rows,
      },
      {
        intro: copy.bookingIntro,
        kind: "button",
        label: copy.bookingButton,
        url: input.bookingUrl,
      },
      ...(input.calendar === null ? [] : [calendarBlock(input.locale, input.calendar)]),
      { kind: "paragraph", text: copy.signOff },
    ],
    locale: input.locale,
    previewText: copy.previewText,
    siteUrl: input.siteUrl,
    subject: copy.subject(input.receiptNumber),
    subjectPrefix: input.subjectPrefix,
  };
}

/** A booking Sofie let in for free: no receipt, nothing to pay. */
export type FreeBookingEmailInput = EmailEnvelope & {
  readonly bookingUrl: string;
  /** The booked days in a calendar; `null` when the course is no longer on the site. */
  readonly calendar: CalendarLinks | null;
  readonly courseTitle: string;
  /** Each chosen day with its time, as the confirmation has them. */
  readonly days: ReadonlyArray<string>;
  readonly firstName: string;
  readonly locale: EmailLocale;
  readonly reference: string;
};

/**
 * "You're in, on me": built like the receipt email, without the receipt
 * (no number, amount, VAT or seller): what she is booked on, that there is
 * nothing to pay and no receipt, the link to the booking's page, and the
 * booked days for a calendar.
 */
export function freeBookingContent(input: FreeBookingEmailInput): EmailContent {
  const copy = FREE_BOOKING_EMAIL_COPY[input.locale];
  const labels = copy.labels;
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      {
        kind: "paragraph",
        text: `${copy.greeting(input.firstName)}\n${copy.intro} ${copy.noReceipt}`,
      },
      {
        kind: "facts",
        rows: [
          [labels.course, input.courseTitle],
          [input.days.length === 1 ? labels.day : labels.days, input.days.join("\n")],
          [labels.reference, input.reference],
        ],
      },
      {
        intro: copy.bookingIntro,
        kind: "button",
        label: copy.bookingButton,
        url: input.bookingUrl,
      },
      ...(input.calendar === null ? [] : [calendarBlock(input.locale, input.calendar)]),
      { kind: "paragraph", text: copy.signOff },
    ],
    locale: input.locale,
    previewText: copy.previewText,
    siteUrl: input.siteUrl,
    subject: copy.subject(input.courseTitle),
    subjectPrefix: input.subjectPrefix,
  };
}

/** A password reset, in the account's language. */
export type PasswordResetEmailInput = EmailEnvelope & {
  readonly locale: EmailLocale;
  readonly resetUrl: string;
};

export function passwordResetContent(input: PasswordResetEmailInput): EmailContent {
  const copy = PASSWORD_RESET_COPY[input.locale];
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      { kind: "paragraph", text: `${copy.greeting}\n${copy.intro}` },
      { intro: copy.buttonIntro, kind: "button", label: copy.button, url: input.resetUrl },
      { kind: "paragraph", text: `${copy.expiry} ${copy.ignore}` },
    ],
    locale: input.locale,
    previewText: copy.intro,
    siteUrl: input.siteUrl,
    subject: copy.subject,
    subjectPrefix: input.subjectPrefix,
  };
}
