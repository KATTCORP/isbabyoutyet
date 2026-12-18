/**
 * Each email's content, from the facts the backend hands over already
 * formatted (dates, amounts, receipt rows) and the copy in `copy.ts`.
 */
import type { EmailBlock, EmailContent, EmailEnvelope, EmailLocale, EmailRow } from "./content";
import {
  CALENDAR_COPY,
  CONFIRMATION_COPY,
  NOTIFICATION_COPY,
  PASSWORD_RESET_COPY,
  RECEIPT_EMAIL_COPY,
} from "./copy";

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

/** A receipt laid out for print: `receiptView` in `backend/src/receipts.ts`. */
export type ReceiptLayout = {
  readonly heading: string;
  readonly note: string;
  readonly rows: ReadonlyArray<EmailRow>;
};

/**
 * Where a booking's money stands when its confirmation goes: `paid` (it was
 * paid with Swish, and the confirmation carries the receipt), or `invoiced`
 * (legacy: booked before Swish payments, and Sofie invoices it by hand).
 */
export type ConfirmationPayment =
  | { readonly kind: "invoiced" }
  | { readonly kind: "paid"; readonly receipt: ReceiptLayout };

/** A booking, as the participant's confirmation says it. */
export type BookingConfirmationEmailInput = EmailEnvelope & {
  /** `1 650 kr` / `SEK 1,650`. */
  readonly amount: string;
  /** The booking's own page, `<site>/booking/<token>`. */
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
  /** Paid, with the receipt; or invoiced by hand (legacy). */
  readonly payment: ConfirmationPayment;
  /** `Malmö Muay Thai, Barkgatan 9, Malmö`. */
  readonly place: string;
  readonly reference: string;
  /** When a course that runs for weeks starts and for how long; `null` for a single class, named by its date. */
  readonly schedule: { readonly start: string; readonly weeks: number } | null;
};

function lines(...texts: ReadonlyArray<string | null>) {
  return texts.filter((text) => text !== null);
}

/**
 * The participant's confirmation, in the language they booked in, once it
 * is paid: what they booked in full, the receipt (or, for an invoiced
 * booking, that the invoice comes by email), the link to the booking's own
 * page, the booked days for a calendar, what to bring (for tjejträning also
 * that the class is without babies) and the Instagram group chat if they
 * gave their handle.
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
    {
      kind: "paragraph",
      text: `${copy.greeting(input.firstName)}\n${input.payment.kind === "paid" ? copy.paidIntro : copy.intro}`,
    },
    {
      kind: "facts",
      rows: [
        [labels.course, input.courseTitle],
        ...schedule,
        [labels.place, input.place],
        [labels.amount, input.amount],
        [labels.reference, input.reference],
      ],
    },
    input.payment.kind === "paid"
      ? {
          heading: input.payment.receipt.heading,
          kind: "receipt",
          note: input.payment.receipt.note,
          rows: input.payment.receipt.rows,
        }
      : { kind: "paragraph", text: copy.invoice },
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
 * goes (when it settles, or 15 minutes after it was paid at the latest):
 * delivered, sent (no delivery report), still on its way, or didn't arrive.
 */
export type NotificationConfirmation = "delivered" | "pending" | "sent" | "undelivered";

/**
 * How the participant is reached, as the admins' notification says it:
 * their email and where its confirmation is, or none (they booked without
 * one; their booking's page shows it confirmed).
 */
export type NotificationContact =
  | {
      readonly confirmation: NotificationConfirmation;
      readonly email: string;
      readonly kind: "email";
    }
  | { readonly kind: "none" };

/** A new booking, as the admins' notification says it: who, what, and how to reach them. */
export type BookingNotificationEmailInput = EmailEnvelope & {
  /** The admin pages, `<site>/admin`, where the personnummer and address are. */
  readonly adminUrl: string;
  readonly amount: string;
  /** `null` when not given; only asked for mammaträning. */
  readonly babyAge: string | null;
  /** The language the participant booked in, and gets their emails in. */
  readonly bookingLocale: EmailLocale;
  /** Their email and where its confirmation is, or none. */
  readonly contact: NotificationContact;
  readonly courseKind: CourseKind;
  readonly courseTitle: string;
  readonly days: ReadonlyArray<string>;
  /** "Hälsa och skador": earlier injuries, complications, anything to know. May be empty. */
  readonly health: string;
  /** Without `@`; `null` when not given. Given means she adds them to the group chat. */
  readonly instagramHandle: string | null;
  readonly name: string;
  readonly reference: string;
  /** A single class is named by its date: one "Dag". */
  readonly singleClass: boolean;
};

function orDash(value: string | null) {
  return value === null || value.length === 0 ? "–" : value;
}

/**
 * The notification to the admins, always in Swedish: who booked what, how
 * to reach them and what they answered, in the order of the form. Never the personnummer or the
 * address: those are only at `/admin`, which it links to.
 */
export function bookingNotificationContent(input: BookingNotificationEmailInput): EmailContent {
  const copy = NOTIFICATION_COPY;
  const labels = copy.labels;
  const rows: Array<EmailRow> = [
    [labels.course, input.courseTitle],
    [input.singleClass ? labels.day : labels.days, input.days.join("\n")],
    [labels.name, input.name],
    [labels.email, input.contact.kind === "email" ? input.contact.email : "–"],
    [labels.instagram, input.instagramHandle === null ? "–" : `@${input.instagramHandle}`],
    [labels.health, orDash(input.health)],
    ...(input.courseKind === "mammatraning"
      ? [[labels.babyAge, orDash(input.babyAge)] as const]
      : []),
    [labels.language, copy.languages[input.bookingLocale]],
    [labels.amount, input.amount],
    [labels.reference, input.reference],
  ];
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      { kind: "paragraph", text: copy.intro(input.courseTitle) },
      {
        kind: "paragraph",
        text:
          input.contact.kind === "email"
            ? copy.confirmation[input.contact.confirmation](input.contact.email)
            : copy.noEmail,
      },
      { kind: "facts", rows },
      { intro: copy.adminIntro, kind: "button", label: copy.adminButton, url: input.adminUrl },
    ],
    locale: "sv",
    previewText: copy.previewText(input.name),
    siteUrl: input.siteUrl,
    subject: copy.subject({ name: input.name, title: input.courseTitle }),
    subjectPrefix: input.subjectPrefix,
  };
}

/** A receipt email: an invoiced (legacy) booking that an admin marked paid. */
export type ReceiptEmailInput = EmailEnvelope & {
  readonly bookingUrl: string;
  /** The booked days in a calendar; `null` when the course is no longer on the site. */
  readonly calendar: CalendarLinks | null;
  readonly firstName: string;
  readonly locale: EmailLocale;
  /** Printed exactly as given: every row of the receipt, in order. */
  readonly receipt: ReceiptLayout;
  /** `SBS-2027-0001`, for the subject. */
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
