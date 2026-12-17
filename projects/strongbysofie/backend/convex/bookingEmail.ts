/**
 * The emails a booking sends, each once (`bookings.emails`), each recorded
 * in `emailDeliveries` with what Resend answered:
 *
 * - when it is made, a confirmation to the participant in their language
 *   (their lasting record, with how to pay when Sofie has saved a bankgiro
 *   or Swish number), sent by `bookings.start` itself, which answers only
 *   once it is accepted; then a notification to every admin account;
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
import type { FunctionReturnType } from "convex/server";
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
import type { Id } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { defaultEmailDeliveryDeps, deliverEmail, emailSiteUrl } from "./authEmail";
import type { SentEmail } from "./emailSender";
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

/** A booking's facts, and the rest of what `bookings.bookingEmailContext` answered. */
type LoadedFacts = {
  readonly facts: BookingNotificationContext;
  readonly found: NonNullable<FunctionReturnType<typeof internal.bookings.bookingEmailContext>>;
};

/** A booking's facts, as `bookings.bookingEmailContext` answers them; `null` when it is gone. */
async function bookingFacts(ctx: ActionCtx, bookingId: Id<"bookings">) {
  const found = await ctx.runQuery(internal.bookings.bookingEmailContext, { bookingId });
  if (!found) {
    return null;
  }
  const facts: BookingNotificationContext = {
    booking: found.booking,
    course: found.course,
    payment: found.payment,
  };
  const loaded: LoadedFacts = { facts, found };
  return loaded;
}

/** How a send ended: what the sender answered, or the message of what it threw (never what was sent). */
export type SendOutcome = { readonly error: string } | { readonly sent: SentEmail };

/** Runs one send and says how it ended, instead of throwing. */
export async function outcomeOf(send: () => Promise<SentEmail>): Promise<SendOutcome> {
  try {
    return { sent: await send() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** The confirmation as `bookings.start` hands it on: how it was sent, and to whom. */
export type SentConfirmation = { readonly sent: SentEmail; readonly to: string };

/**
 * Sends a just-made booking's confirmation to the participant and answers
 * once the sender has it: logged on a local backend, accepted by Resend on
 * Vercel (with Resend's id). Throws when it can't be sent (Resend refused
 * it, with Resend's reason; the booking's link can't be made; …), so
 * `bookings.start` can undo the booking instead of leaving one nobody was
 * told about.
 */
export async function sendConfirmation(
  ctx: ActionCtx,
  bookingId: Id<"bookings">,
): Promise<SentConfirmation> {
  const loaded = await bookingFacts(ctx, bookingId);
  if (!loaded) {
    throw new Error("The booking to confirm is gone");
  }
  const context: BookingEmailContext = {
    ...loaded.facts,
    bookingUrl: await bookingUrlFrom(loaded.found.accessTokenEncrypted),
  };
  const sent = await deliverEmail({
    deps: defaultEmailDeliveryDeps(),
    render: async (envelope) =>
      await renderBookingConfirmationEmail(confirmationEmailInput(context, envelope)),
    to: context.booking.participant.email,
  });
  const confirmation: SentConfirmation = { sent, to: context.booking.participant.email };
  return confirmation;
}

/**
 * Scheduled by `bookings.start` once the confirmation is accepted: notifies
 * each admin and records each notification (`emailDeliveries`), refused
 * ones too. Every admin is tried: a failure is logged
 * (`booking.notification_failed`, with the reference and the reason, e.g.
 * Resend's own error), and once all are tried the action fails with each
 * of them in its message, so it shows in the Convex logs and in Sentry
 * (README, Deploy). Does nothing for a booking whose admins were already
 * notified, so a retry never notifies twice.
 */
export const sendAdminNotifications = internalAction({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const loaded = await bookingFacts(ctx, args.bookingId);
    if (!loaded || loaded.found.notified) {
      return null;
    }
    const facts = loaded.facts;
    const reference = facts.booking.reference;
    const deps = defaultEmailDeliveryDeps();
    const adminUrl = `${emailSiteUrl()}/admin`;
    const admins = loaded.found.notifyEmails;
    const failures: Array<string> = [];
    for (const [index, to] of admins.entries()) {
      const outcome = await outcomeOf(
        async () =>
          await deliverEmail({
            deps,
            render: async (envelope) =>
              await renderBookingNotificationEmail(
                notificationEmailInput({ adminUrl, context: facts }, envelope),
              ),
            to,
          }),
      );
      if ("error" in outcome) {
        console.error("booking.notification_failed", { reason: outcome.error, reference });
        failures.push(`notification ${index + 1} of ${admins.length}: ${outcome.error}`);
      }
      await ctx.runMutation(internal.emailDeliveries.recordSent, {
        ...deliveryOutcome(outcome),
        bookingId: args.bookingId,
        kind: "notification",
        to,
      });
    }
    if (failures.length > 0) {
      throw new Error(`Booking ${reference}: couldn't send ${failures.join("; ")}`);
    }
    return null;
  },
  returns: v.null(),
});

/** How a send ended, as a delivery row records it. */
type DeliveryOutcome = {
  readonly problem: string | null;
  readonly resendId: string | null;
  readonly status: "accepted" | "logged" | "rejected";
};

/** A send's outcome as `emailDeliveries.recordSent` takes it. */
function deliveryOutcome(outcome: SendOutcome): DeliveryOutcome {
  if ("error" in outcome) {
    return { problem: outcome.error, resendId: null, status: "rejected" };
  }
  return {
    problem: null,
    resendId: outcome.sent.resendId,
    status: outcome.sent.via === "log" ? "logged" : "accepted",
  };
}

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
    const to = context.participant.email;
    const outcome = await outcomeOf(
      async () =>
        await deliverEmail({
          deps: defaultEmailDeliveryDeps(),
          render: async (envelope) =>
            await renderReceiptEmail(receiptEmailInput(context, envelope)),
          to,
        }),
    );
    await ctx.runMutation(internal.emailDeliveries.recordSent, {
      ...deliveryOutcome(outcome),
      bookingId: args.bookingId,
      kind: "receipt",
      to,
    });
    if ("error" in outcome) {
      // Seen failing in the dashboard; the row tells Sofie on the booking's card.
      throw new Error(`Receipt ${found.receipt.number} wasn't sent: ${outcome.error}`);
    }
    await ctx.runMutation(internal.bookings.markEmailed, { ...args, email: "receipt" });
    return null;
  },
  returns: v.null(),
});
