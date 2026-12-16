/**
 * The emails a booking sends, each once (`bookings.emails`):
 *
 * - when it is made, a confirmation to the participant in their language
 *   (their only lasting record: nothing public reads a booking back) and a
 *   notification to every admin account;
 * - when Sofie marks it paid, the receipt to the participant.
 *
 * No email carries a personnummer or the participant's address. Delivered
 * through the `EmailSender` port like the password-reset email: logged on
 * local backends, Resend on Vercel.
 */
import { v } from "convex/values";
import type { BookingDetails, Experience } from "../src/bookings";
import type { CourseKind, CourseSession, CourseVenue, Localized } from "../src/courses";
import type { SupportedLocale } from "../src/i18n";
import { bookingPageUrl } from "../src/accessToken";
import { formatPhone } from "../src/phone";
import { formatDay, formatSek, openedReceipt, receiptView, sessionLines } from "../src/receipts";
import type { Receipt, ReceiptView } from "../src/receipts";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import { defaultEmailDeliveryDeps, escapeHtml } from "./authEmail";
import type { EmailDeliveryDeps, RenderedEmail } from "./authEmail";
import { resolveEmailIdentity, resolveEmailSender } from "./emailSender";
import type { EmailAddress } from "./emailSender";
import { openWithDeploymentKey } from "./personalData";

/**
 * A new booking and its course, as `bookings.bookingEmailContext` hands them
 * over: only what the emails print, so no personnummer and no address.
 */
export type BookingEmailContext = {
  readonly booking: {
    readonly amountSek: number;
    readonly details: BookingDetails;
    readonly locale: SupportedLocale;
    readonly participant: { readonly email: string; readonly name: string; readonly phone: string };
    readonly reference: string;
    readonly sessionIds: ReadonlyArray<string>;
  };
  /** The booking's own page, `<site>/booking/<token>`; the notification to admins never has it. */
  readonly bookingUrl: string;
  readonly course: {
    readonly kind: CourseKind;
    readonly sessions: ReadonlyArray<CourseSession>;
    readonly startDate: string;
    readonly title: Localized;
    readonly venue: CourseVenue;
    readonly weeks: number;
  };
};

/** A paid booking's receipt, opened, and who it goes to. */
export type ReceiptEmailContext = {
  /** The booking's own page, `<site>/booking/<token>`. */
  readonly bookingUrl: string;
  readonly locale: SupportedLocale;
  readonly participant: { readonly email: string; readonly name: string };
  readonly receipt: Receipt;
};

type EmailRows = ReadonlyArray<readonly [label: string, value: string]>;

/** A paragraph, label/value rows, or the receipt. Both renderings come from these. */
type EmailBlock =
  | { readonly kind: "paragraph"; readonly text: string }
  | { readonly kind: "receipt"; readonly view: ReceiptView }
  | { readonly kind: "rows"; readonly rows: EmailRows };

/**
 * Each chosen session day with its note, e.g. `Tisdagar 10:00–11:00 (Bara
 * mammor)`, or with its date for a single class.
 */
function chosenDays(context: BookingEmailContext, locale: SupportedLocale) {
  const { booking, course } = context;
  const chosen = booking.sessionIds.flatMap(
    (id) => course.sessions.find((candidate) => candidate.id === id) ?? [],
  );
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

function venueLine(course: BookingEmailContext["course"]) {
  return `${course.venue.name}, ${course.venue.address}, ${course.venue.city}`;
}

type ConfirmationCopy = {
  readonly bring: Record<CourseKind, string>;
  readonly greeting: (name: string) => string;
  readonly groupChatLater: string;
  readonly groupChatWithHandle: (handle: string) => string;
  readonly intro: string;
  readonly invoice: string;
  readonly labels: Record<
    "amount" | "course" | "day" | "days" | "place" | "reference" | "start" | "weeks",
    string
  >;
  readonly signature: string;
  readonly signOff: string;
  readonly subject: (title: string) => string;
  readonly weeks: (weeks: number) => string;
};

/** Before the link to the booking's own page, in the confirmation and the receipt email. */
const SEE_BOOKING = {
  en: "See your booking, and where it stands, any time:",
  sv: "Se din bokning, och hur det går med den, när du vill:",
} as const satisfies Record<SupportedLocale, string>;

/**
 * The address of a booking's own page, from its sealed token. Throws when
 * the token can't be opened (the deployment's key changed), so the email
 * is retried or seen failing rather than sent without its link.
 */
async function bookingUrlFrom(sealed: string) {
  const [token] = await openWithDeploymentKey([{ sealed, what: "bookings.accessToken" }]);
  if (token === null || token === undefined) {
    throw new Error("A booking's access token is unreadable");
  }
  return bookingPageUrl({ siteUrl: env.SITE_URL ?? "", token });
}

const CONFIRMATION_COPY = {
  en: {
    bring: {
      mammatraning:
        "Bring comfy workout clothes, a water bottle and a blanket or bouncer for your little one. Babies are always welcome, and we pause for feeds, nappy changes and cuddles whenever needed. No experience needed: we start from the basics. 🥊",
      tjejtraning:
        "This is proper muay thai at a higher pace, so expect to get sweaty! Bring workout clothes, a water bottle and a towel. No gloves of your own? You can borrow a pair. 🔥\n\nThis class is your own time, so you come to it without your baby. 💛",
    },
    greeting: (name: string) => `Hi ${name}!`,
    groupChatLater: "I'll be in touch about the Instagram group chat before we start.",
    groupChatWithHandle: (handle: string) =>
      `I'll add you (@${handle}) to the Instagram group chat before we start.`,
    intro: "I'm so happy you're joining me! Your place is booked. 💛",
    invoice:
      "The invoice comes from me in a separate email. Once it's paid I'll send you a receipt, which also works for a wellness allowance (friskvårdsbidrag).",
    labels: {
      amount: "Price",
      course: "Course",
      day: "Day",
      days: "Days",
      place: "Place",
      reference: "Booking reference",
      start: "Starts",
      weeks: "Length",
    },
    signature: "Hugs, Sofie",
    signOff: "See you on the mat! 🥊",
    subject: (title: string) => `You're booked: ${title} 🥊`,
    weeks: (weeks: number) => `${weeks} weeks`,
  },
  sv: {
    bring: {
      mammatraning:
        "Ta med bekväma träningskläder, en vattenflaska och gärna en filt eller babysitter till din lilla. Bebisar är alltid välkomna, och vi pausar för amning, blöjbyten och gos när det behövs. Inga förkunskaper krävs: vi börjar från grunden. 🥊",
      tjejtraning:
        "Det här är vanlig thaiboxning i högre tempo, så räkna med att bli svettig! Ta med träningskläder, en vattenflaska och en handduk. Har du inga egna handskar finns det att låna. 🔥\n\nTjejpasset är din egen stund, så dit kommer du utan bebis. 💛",
    },
    greeting: (name: string) => `Hej ${name}!`,
    groupChatLater: "Jag hör av mig om gruppchatten på Instagram innan vi börjar.",
    groupChatWithHandle: (handle: string) =>
      `Jag lägger till dig (@${handle}) i gruppchatten på Instagram innan vi börjar.`,
    intro: "Vad roligt att du vill träna med mig! Din plats är bokad. 💛",
    invoice:
      "Fakturan kommer från mig i ett separat mejl. När den är betald skickar jag ett kvitto, som också funkar för friskvårdsbidrag.",
    labels: {
      amount: "Pris",
      course: "Kurs",
      day: "Dag",
      days: "Dagar",
      place: "Plats",
      reference: "Bokningsnummer",
      start: "Start",
      weeks: "Längd",
    },
    signature: "Kram, Sofie",
    signOff: "Vi ses på mattan! 🥊",
    subject: (title: string) => `Du är bokad: ${title} 🥊`,
    weeks: (weeks: number) => `${weeks} veckor`,
  },
} as const satisfies Record<SupportedLocale, ConfirmationCopy>;

function rowsText(rows: EmailRows) {
  return rows
    .map(([label, value]) => {
      // Continuation lines line up under the first one.
      const indent = `\n${" ".repeat(label.length + 2)}`;
      return `${label}: ${value.replaceAll("\n", indent)}`;
    })
    .join("\n");
}

function htmlLines(value: string) {
  return escapeHtml(value).replaceAll("\n", "<br>");
}

const RECEIPT_RULE = "=".repeat(40);

/** The receipt between two rules, so it stands apart in a plain-text client. */
function receiptText(view: ReceiptView) {
  return [
    RECEIPT_RULE,
    view.heading.toUpperCase(),
    RECEIPT_RULE,
    rowsText(view.rows),
    RECEIPT_RULE,
    "",
    view.note,
  ].join("\n");
}

const RECEIPT_CELL_STYLE = "padding:6px 14px;border-top:1px solid #bbbbbb;vertical-align:top";

/**
 * The receipt as a table that reads the same in a mail client and on paper:
 * inline styles only, dark text on white, a border instead of a tinted
 * background (which printers drop).
 */
function receiptHtml(view: ReceiptView) {
  const rows = view.rows.map(
    ([label, value]) =>
      `<tr><th scope="row" style="${RECEIPT_CELL_STYLE};font-weight:normal;text-align:left;white-space:nowrap">${escapeHtml(label)}</th><td style="${RECEIPT_CELL_STYLE}">${htmlLines(value)}</td></tr>`,
  );
  return [
    `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;border:2px solid #111111;background:#ffffff;color:#111111;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.4">`,
    `<tr><th colspan="2" style="padding:10px 14px;font-size:18px;text-align:left">${escapeHtml(view.heading)}</th></tr>`,
    ...rows,
    "</table>",
    `<p>${htmlLines(view.note)}</p>`,
  ].join("\n");
}

function blockText(block: EmailBlock) {
  switch (block.kind) {
    case "paragraph": {
      return block.text;
    }
    case "receipt": {
      return receiptText(block.view);
    }
    case "rows": {
      return rowsText(block.rows);
    }
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

function blockHtml(block: EmailBlock) {
  switch (block.kind) {
    case "paragraph": {
      return `<p>${htmlLines(block.text)}</p>`;
    }
    case "receipt": {
      return receiptHtml(block.view);
    }
    case "rows": {
      const rows = block.rows.map(
        ([label, value]) =>
          `<tr><td style="padding:2px 12px 2px 0;color:#666;vertical-align:top">${escapeHtml(label)}</td><td>${htmlLines(value)}</td></tr>`,
      );
      return `<table>${rows.join("")}</table>`;
    }
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

function renderBlocks(blocks: ReadonlyArray<EmailBlock>): Pick<RenderedEmail, "html" | "text"> {
  return {
    html: blocks.map((block) => blockHtml(block)).join("\n"),
    text: blocks.map((block) => blockText(block)).join("\n\n"),
  };
}

/**
 * When the course meets: a start date, a length and weekdays for a course
 * that runs for weeks; just the dated day for a single class (`weeks: 1`).
 */
function scheduleRows(context: BookingEmailContext, locale: SupportedLocale): EmailRows {
  const copy = CONFIRMATION_COPY[locale];
  const course = context.course;
  const days = chosenDays(context, locale);
  if (course.weeks === 1) {
    return [[days.length === 1 ? copy.labels.day : copy.labels.days, days.join("\n")]];
  }
  return [
    [copy.labels.days, days.join("\n")],
    [copy.labels.start, formatDay(locale, course.startDate)],
    [copy.labels.weeks, copy.weeks(course.weeks)],
  ];
}

/**
 * The participant's confirmation, in the language they booked in: what they
 * booked in full (course, days and times, start, length, place, price,
 * reference), that the invoice comes separately, what to bring (for
 * tjejträning also that the class is without babies; at mammaträning they
 * are welcome), and the Instagram group chat if they asked to join.
 */
export function renderBookingConfirmationEmail(
  context: BookingEmailContext,
  subjectPrefix: string,
): RenderedEmail {
  const { booking, course } = context;
  const locale = booking.locale;
  const copy = CONFIRMATION_COPY[locale];
  const title = course.title[locale];
  const groupChat = booking.details.joinGroupChat
    ? booking.details.instagramHandle === null
      ? copy.groupChatLater
      : copy.groupChatWithHandle(booking.details.instagramHandle)
    : null;
  const blocks: Array<EmailBlock> = [
    { kind: "paragraph", text: copy.greeting(firstName(booking.participant.name)) },
    { kind: "paragraph", text: copy.intro },
    {
      kind: "rows",
      rows: [
        [copy.labels.course, title],
        ...scheduleRows(context, locale),
        [copy.labels.place, venueLine(course)],
        [copy.labels.amount, formatSek(locale, booking.amountSek)],
        [copy.labels.reference, booking.reference],
      ],
    },
    { kind: "paragraph", text: copy.invoice },
    { kind: "paragraph", text: `${SEE_BOOKING[locale]} ${context.bookingUrl}` },
    { kind: "paragraph", text: copy.bring[course.kind] },
    ...(groupChat === null ? [] : [{ kind: "paragraph", text: groupChat } as const]),
    { kind: "paragraph", text: `${copy.signOff}\n${copy.signature}` },
  ];
  return { ...renderBlocks(blocks), subject: `${subjectPrefix}${copy.subject(title)}` };
}

const EXPERIENCE_LABELS = {
  experienced: "Har tränat en hel del",
  new: "Helt ny",
  some: "Har provat lite",
} as const satisfies Record<Experience, string>;

function orDash(value: string | null) {
  return value === null || value.length === 0 ? "–" : value;
}

/** A new booking, and where its notification says the invoice details are. */
export type NotificationInput = {
  /** The admin pages' address, `<SITE_URL>/admin`. */
  readonly adminUrl: string;
  readonly context: BookingEmailContext;
};

/**
 * The notification to the admins (always in Swedish): who booked what, how
 * to reach them and what they wrote. The personnummer and the address for
 * the invoice are only at `/admin`.
 */
export function renderBookingNotificationEmail(
  input: NotificationInput,
  subjectPrefix: string,
): RenderedEmail {
  const { booking, course } = input.context;
  const details = booking.details;
  const rows: Array<readonly [string, string]> = [
    ["Kurs", course.title.sv],
    [course.weeks === 1 ? "Dag" : "Dagar", chosenDays(input.context, "sv").join("\n")],
    ["Namn", booking.participant.name],
    ["E-post", booking.participant.email],
    ["Telefon", formatPhone(booking.participant.phone)],
    ["Erfarenhet", EXPERIENCE_LABELS[details.experience]],
    ...(course.kind === "mammatraning"
      ? [["Bebisens ålder", orDash(details.babyAge)] as const]
      : []),
    ["Instagram", details.instagramHandle === null ? "–" : `@${details.instagramHandle}`],
    ["Gruppchatten", details.joinGroupChat ? "Ja, lägg till" : "Nej tack"],
    ["Meddelande", orDash(details.note)],
    ["Språk", booking.locale === "sv" ? "Svenska" : "Engelska"],
    ["Belopp", formatSek("sv", booking.amountSek)],
    ["Bokningsnummer", booking.reference],
  ];
  const blocks: Array<EmailBlock> = [
    { kind: "paragraph", text: `Ny bokning till ${course.title.sv}! 🎉` },
    { kind: "rows", rows },
    {
      kind: "paragraph",
      text: `Personnummer och adress till fakturan hittar du i admin: ${input.adminUrl}`,
    },
  ];
  return {
    ...renderBlocks(blocks),
    subject: `${subjectPrefix}Ny bokning: ${booking.participant.name}, ${course.title.sv}`,
  };
}

const RECEIPT_EMAIL_COPY = {
  en: {
    greeting: (name: string) => `Hi ${name}!`,
    intro: "Thank you, your payment has arrived! Here is your receipt. 💛",
    signOff: "See you on the mat! 🥊\nHugs, Sofie",
    subject: (number: string) => `Your receipt ${number}`,
  },
  sv: {
    greeting: (name: string) => `Hej ${name}!`,
    intro: "Tack, din betalning har kommit in! Här är ditt kvitto. 💛",
    signOff: "Vi ses på mattan! 🥊\nKram, Sofie",
    subject: (number: string) => `Ditt kvitto ${number}`,
  },
} as const satisfies Record<
  SupportedLocale,
  {
    greeting: (name: string) => string;
    intro: string;
    signOff: string;
    subject: (number: string) => string;
  }
>;

/**
 * The receipt email, in the language the participant booked in: the receipt
 * printed from the copy saved on the booking, so it never changes.
 */
export function renderReceiptEmail(
  context: ReceiptEmailContext,
  subjectPrefix: string,
): RenderedEmail {
  const copy = RECEIPT_EMAIL_COPY[context.locale];
  const blocks: Array<EmailBlock> = [
    { kind: "paragraph", text: copy.greeting(firstName(context.participant.name)) },
    { kind: "paragraph", text: copy.intro },
    { kind: "receipt", view: receiptView(context.receipt, context.locale) },
    { kind: "paragraph", text: `${SEE_BOOKING[context.locale]} ${context.bookingUrl}` },
    { kind: "paragraph", text: copy.signOff },
  ];
  return {
    ...renderBlocks(blocks),
    subject: `${subjectPrefix}${copy.subject(context.receipt.number)}`,
  };
}

/** A message, who it goes to, and how it is delivered. */
type Delivery = {
  readonly deps: EmailDeliveryDeps;
  readonly render: (subjectPrefix: string) => RenderedEmail;
  readonly to: string;
};

async function deliver(delivery: Delivery) {
  const deps = delivery.deps;
  const identity = resolveEmailIdentity(deps.env);
  const sender =
    deps.sender ?? resolveEmailSender({ env: deps.env, fetchImpl: deps.fetchImpl, log: deps.log });
  const from: EmailAddress = { address: identity.address, name: identity.name };
  await sender.send({ ...delivery.render(identity.subjectPrefix), from, to: delivery.to });
}

/**
 * Scheduled by `bookings.start`. Sends the participant's confirmation and
 * marks it sent, then notifies each admin. A notification that fails is
 * logged by booking reference and doesn't undo the rest. Does nothing for a
 * booking that was already emailed.
 */
export const sendBookingEmails = internalAction({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const found = await ctx.runQuery(internal.bookings.bookingEmailContext, args);
    if (!found) {
      return null;
    }
    const context: BookingEmailContext = {
      booking: found.booking,
      bookingUrl: await bookingUrlFrom(found.accessTokenEncrypted),
      course: found.course,
    };
    const deps = defaultEmailDeliveryDeps();
    await deliver({
      deps,
      render: (prefix) => renderBookingConfirmationEmail(context, prefix),
      to: context.booking.participant.email,
    });
    await ctx.runMutation(internal.bookings.markEmailed, { ...args, email: "confirmation" });

    const adminUrl = `${env.SITE_URL ?? ""}/admin`;
    for (const to of found.notifyEmails) {
      await deliver({
        deps,
        render: (prefix) => renderBookingNotificationEmail({ adminUrl, context }, prefix),
        to,
      }).catch(() => {
        console.error("booking.notification_failed", { reference: context.booking.reference });
      });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * Scheduled by `bookings.markPaid`. Opens the seller's organisation number
 * on the stored receipt, sends the receipt to the participant and marks it
 * sent. Does nothing for a booking whose receipt was already emailed.
 */
export const sendReceiptEmail = internalAction({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const found = await ctx.runQuery(internal.bookings.receiptEmailContext, args);
    if (!found) {
      return null;
    }
    const [organisationNumber] = await openWithDeploymentKey([
      {
        sealed: found.receipt.seller.organisationNumberEncrypted,
        what: `receipt ${found.receipt.number} seller.organisationNumber`,
      },
    ]);
    if (organisationNumber === null || organisationNumber === undefined) {
      throw new Error(`Receipt ${found.receipt.number} can't be printed: its seller is unreadable`);
    }
    const context: ReceiptEmailContext = {
      bookingUrl: await bookingUrlFrom(found.accessTokenEncrypted),
      locale: found.locale,
      participant: found.participant,
      receipt: openedReceipt({ organisationNumber, receipt: found.receipt }),
    };
    await deliver({
      deps: defaultEmailDeliveryDeps(),
      render: (prefix) => renderReceiptEmail(context, prefix),
      to: context.participant.email,
    });
    await ctx.runMutation(internal.bookings.markEmailed, { ...args, email: "receipt" });
    return null;
  },
  returns: v.null(),
});
