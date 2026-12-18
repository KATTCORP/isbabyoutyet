import { createElement } from "react";
import { render } from "react-email";
import type { EmailContent, RenderedEmail } from "./content";
import {
  bookingConfirmationContent,
  bookingNotificationContent,
  classCancelledContent,
  passwordResetContent,
  receiptContent,
} from "./emails";
import type {
  BookingConfirmationEmailInput,
  BookingNotificationEmailInput,
  ClassCancelledEmailInput,
  PasswordResetEmailInput,
  ReceiptEmailInput,
} from "./emails";
import { EmailDocument } from "./layout";
import { emailText } from "./text";

/** One message's HTML and text, from its content, with the subject prefixed. */
async function renderContent(content: EmailContent): Promise<RenderedEmail> {
  return {
    html: await render(createElement(EmailDocument, { content })),
    subject: `${content.subjectPrefix}${content.subject}`,
    text: emailText(content),
  };
}

/*
 * One function per email: what the backend sends with and what the admin's
 * email preview shows. Convex stays on `.ts` and calls these instead of
 * importing JSX.
 */

export async function renderBookingConfirmationEmail(input: BookingConfirmationEmailInput) {
  return await renderContent(bookingConfirmationContent(input));
}

export async function renderBookingNotificationEmail(input: BookingNotificationEmailInput) {
  return await renderContent(bookingNotificationContent(input));
}

export async function renderReceiptEmail(input: ReceiptEmailInput) {
  return await renderContent(receiptContent(input));
}

export async function renderPasswordResetEmail(input: PasswordResetEmailInput) {
  return await renderContent(passwordResetContent(input));
}

export async function renderClassCancelledEmail(input: ClassCancelledEmailInput) {
  return await renderContent(classCancelledContent(input));
}
