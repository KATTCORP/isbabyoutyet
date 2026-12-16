/**
 * Each email's content, from the facts the backend hands over already
 * formatted (dates, amounts, receipt rows) and the copy in `copy.ts`.
 */
import type { EmailBlock, EmailContent, EmailEnvelope, EmailLocale, EmailRow } from "./content";
import {
  CONFIRMATION_COPY,
  NOTIFICATION_COPY,
  PASSWORD_RESET_COPY,
  RECEIPT_EMAIL_COPY,
} from "./copy";
import type { PaymentWords } from "./copy";

type CourseKind = "mammatraning" | "tjejtraning";

/** How to pay a booking, formatted: amount and due date as the participant reads them. */
export type PaymentDetails = PaymentWords;

/** A new booking, as the participant's confirmation says it. */
export type BookingConfirmationEmailInput = EmailEnvelope & {
  /** `1 650,00 kr` / `SEK 1,650.00`. */
  readonly amount: string;
  /** The booking's own page, `<site>/booking/<token>`. */
  readonly bookingUrl: string;
  readonly courseKind: CourseKind;
  readonly courseTitle: string;
  /** Each chosen day with its time and note, in the order chosen: `Tisdagar 10:00–11:00 (Bara mammor)`, or a single class's date. */
  readonly days: ReadonlyArray<string>;
  readonly firstName: string;
  /** `null` when they didn't ask to join the Instagram group chat. */
  readonly groupChat: { readonly instagramHandle: string | null } | null;
  readonly locale: EmailLocale;
  /** How to pay; `null` when Sofie has no bankgiro or Swish saved, and the invoice comes by email. */
  readonly payment: PaymentDetails | null;
  /** `Malmö Muay Thai, Barkgatan 9, Malmö`. */
  readonly place: string;
  readonly reference: string;
  /** When a course that runs for weeks starts and for how long; `null` for a single class, named by its date. */
  readonly schedule: { readonly start: string; readonly weeks: number } | null;
};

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
    outro: copy.outro,
    rows,
    title: copy.title,
  };
}

/**
 * The participant's confirmation, in the language they booked in: what
 * they booked in full, how to pay (or that the invoice comes by email), the
 * link to the booking's own page, what to bring (for tjejträning also that
 * the class is without babies) and the Instagram group chat if they asked.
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
    input.groupChat === null
      ? null
      : input.groupChat.instagramHandle === null
        ? copy.groupChatLater
        : copy.groupChatWithHandle(input.groupChat.instagramHandle);
  const blocks: Array<EmailBlock> = [
    { kind: "heading", text: copy.heading },
    { kind: "paragraph", text: `${copy.greeting(input.firstName)}\n${copy.intro}` },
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
    input.payment === null
      ? { kind: "paragraph", text: copy.invoice }
      : paymentBlock(input.locale, input.payment),
    {
      intro: copy.bookingIntro,
      kind: "button",
      label: copy.bookingButton,
      url: input.bookingUrl,
    },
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

/** A new booking, as the admins' notification says it: who, what, and how to reach them. */
export type BookingNotificationEmailInput = EmailEnvelope & {
  /** The admin pages, `<site>/admin`, where the personnummer and address are. */
  readonly adminUrl: string;
  readonly amount: string;
  /** `null` when not given; only asked for mammaträning. */
  readonly babyAge: string | null;
  /** The language the participant booked in, and gets their emails in. */
  readonly bookingLocale: EmailLocale;
  readonly courseKind: CourseKind;
  readonly courseTitle: string;
  readonly days: ReadonlyArray<string>;
  readonly email: string;
  readonly experience: keyof typeof NOTIFICATION_COPY.experience;
  /** Without `@`; `null` when not given. */
  readonly instagramHandle: string | null;
  readonly joinGroupChat: boolean;
  readonly name: string;
  /** May be empty. */
  readonly note: string;
  /** As it is written: `070-123 45 67`. */
  readonly phone: string;
  readonly reference: string;
  /** A single class is named by its date: one "Dag". */
  readonly singleClass: boolean;
};

function orDash(value: string | null) {
  return value === null || value.length === 0 ? "–" : value;
}

/**
 * The notification to the admins, always in Swedish: who booked what, how
 * to reach them and what they wrote. Never the personnummer or the
 * address: those are only at `/admin`, which it links to.
 */
export function bookingNotificationContent(input: BookingNotificationEmailInput): EmailContent {
  const copy = NOTIFICATION_COPY;
  const labels = copy.labels;
  const rows: Array<EmailRow> = [
    [labels.course, input.courseTitle],
    [input.singleClass ? labels.day : labels.days, input.days.join("\n")],
    [labels.name, input.name],
    [labels.email, input.email],
    [labels.phone, input.phone],
    [labels.experience, copy.experience[input.experience]],
    ...(input.courseKind === "mammatraning"
      ? [[labels.babyAge, orDash(input.babyAge)] as const]
      : []),
    [labels.instagram, input.instagramHandle === null ? "–" : `@${input.instagramHandle}`],
    [labels.groupChat, input.joinGroupChat ? copy.groupChat.yes : copy.groupChat.no],
    [labels.note, orDash(input.note)],
    [labels.language, copy.languages[input.bookingLocale]],
    [labels.amount, input.amount],
    [labels.reference, input.reference],
  ];
  return {
    blocks: [
      { kind: "heading", text: copy.heading },
      { kind: "paragraph", text: copy.intro(input.courseTitle) },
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

/** A receipt laid out for print: `receiptView` in `backend/src/receipts.ts`. */
export type ReceiptLayout = {
  readonly heading: string;
  readonly note: string;
  readonly rows: ReadonlyArray<EmailRow>;
};

/** A paid booking's receipt email. */
export type ReceiptEmailInput = EmailEnvelope & {
  readonly bookingUrl: string;
  readonly firstName: string;
  readonly locale: EmailLocale;
  /** Printed exactly as given: every row of the receipt, in order. */
  readonly receipt: ReceiptLayout;
  /** `SBS-2027-0001`, for the subject. */
  readonly receiptNumber: string;
};

/**
 * The receipt email, in the participant's language: the receipt itself,
 * every row as the backend made it from the fixed copy on the booking, and
 * the link to the booking's page.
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
