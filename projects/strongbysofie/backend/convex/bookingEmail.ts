/**
 * The emails a booking sends, each once (`bookings.emails`):
 *
 * - when it is made, a confirmation to the participant in their language
 *   (their lasting record, with how to pay when Sofie has saved a bankgiro
 *   or Swish number) and a notification to every admin account;
 * - when Sofie marks it paid, the receipt to the participant.
 *
 * The facts are formatted by `src/emailInputs.ts` and laid out by
 * `@strongbysofie/email`. No email carries a personnummer or the
 * participant's address. Delivered through `deliverEmail` like the
 * password-reset email: logged on local backends, Resend on Vercel.
 */
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import { v } from "convex/values";
import { bookingPageUrl } from "../src/accessToken";
import {
  confirmationEmailInput,
  notificationEmailInput,
  receiptEmailInput,
} from "../src/emailInputs";
import type {
  BookingEmailContext,
  BookingNotificationContext,
  ReceiptEmailContext,
} from "../src/emailInputs";
import { openedReceipt } from "../src/receipts";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { defaultEmailDeliveryDeps, deliverEmail, emailSiteUrl } from "./authEmail";
import { openWithDeploymentKey } from "./personalData";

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
  return bookingPageUrl({ siteUrl: emailSiteUrl(), token });
}

/** Runs one send: `null` when it went out, otherwise what its error says. */
async function failureOf(send: () => Promise<void>) {
  try {
    await send();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/**
 * Scheduled by `bookings.start`. Sends the participant's confirmation and
 * marks it sent, then notifies each admin. Every email is tried, whatever
 * happened to the others: a failure is logged (`booking.confirmation_failed`
 * / `booking.notification_failed`, with the reference and the reason), and
 * once all are tried the action fails with each of them in its message, so
 * the failure shows in the Convex logs and in Sentry (README, Deploy).
 * Does nothing for a booking whose confirmation already went out; a run
 * again after a failed confirmation notifies the admins again.
 */
export const sendBookingEmails = internalAction({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const found = await ctx.runQuery(internal.bookings.bookingEmailContext, args);
    if (!found) {
      return null;
    }
    const facts: BookingNotificationContext = {
      booking: found.booking,
      course: found.course,
      payment: found.payment,
    };
    const reference = facts.booking.reference;
    const deps = defaultEmailDeliveryDeps();
    const failures: Array<string> = [];

    const confirmationFailure = await failureOf(async () => {
      const context: BookingEmailContext = {
        ...facts,
        bookingUrl: await bookingUrlFrom(found.accessTokenEncrypted),
      };
      await deliverEmail({
        deps,
        render: async (envelope) =>
          await renderBookingConfirmationEmail(confirmationEmailInput(context, envelope)),
        to: context.booking.participant.email,
      });
      await ctx.runMutation(internal.bookings.markEmailed, { ...args, email: "confirmation" });
    });
    if (confirmationFailure !== null) {
      console.error("booking.confirmation_failed", { reason: confirmationFailure, reference });
      failures.push(`the confirmation: ${confirmationFailure}`);
    }

    const adminUrl = `${emailSiteUrl()}/admin`;
    const admins = found.notifyEmails.length;
    for (const [index, to] of found.notifyEmails.entries()) {
      const failure = await failureOf(async () => {
        await deliverEmail({
          deps,
          render: async (envelope) =>
            await renderBookingNotificationEmail(
              notificationEmailInput({ adminUrl, context: facts }, envelope),
            ),
          to,
        });
      });
      if (failure !== null) {
        console.error("booking.notification_failed", { reason: failure, reference });
        failures.push(`notification ${index + 1} of ${admins}: ${failure}`);
      }
    }

    if (failures.length > 0) {
      throw new Error(`Booking ${reference}: couldn't send ${failures.join("; ")}`);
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
      calendar: found.calendar,
      locale: found.locale,
      participant: found.participant,
      receipt: openedReceipt({ organisationNumber, receipt: found.receipt }),
    };
    await deliverEmail({
      deps: defaultEmailDeliveryDeps(),
      render: async (envelope) => await renderReceiptEmail(receiptEmailInput(context, envelope)),
      to: context.participant.email,
    });
    await ctx.runMutation(internal.bookings.markEmailed, { ...args, email: "receipt" });
    return null;
  },
  returns: v.null(),
});
