/**
 * The emails a booking sends, each written down in `emailDeliveries` and
 * tried until it goes (`emailDeliveries.recordAttempt` decides what follows
 * each attempt):
 *
 * - when it is made, a confirmation to the participant in their language
 *   (their lasting record, with how to pay when Sofie has saved a bankgiro
 *   or Swish number), first tried by `bookings.start` itself, so a mistyped
 *   address is caught while they are on the form; then a notification to
 *   every admin account;
 * - when Sofie marks it paid, the receipt to the participant.
 *
 * The facts are formatted by `src/emailInputs.ts` and laid out by
 * `@strongbysofie/email`. No email carries a personnummer or the
 * participant's address. Delivered through `deliverEmail` like the
 * password-reset email (logged on local backends, Resend on Vercel), each
 * attempt recorded in the Resend component (`resendComponent.ts`) and sent
 * with the idempotency key `<bookingId>:<kind>`, so a retry never sends
 * twice.
 */
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope, RenderedEmail } from "@strongbysofie/email";
import type { FunctionReturnType } from "convex/server";
import { v } from "convex/values";
import { bookingPageUrl } from "../src/accessToken";
import {
  confirmationEmailInput,
  notificationEmailInput,
  receiptEmailInput,
} from "../src/emailInputs";
import type { BookingNotificationContext, ReceiptEmailContext } from "../src/emailInputs";
import type { BookingEmailKind } from "../src/emailDeliveries";
import { openedReceipt } from "../src/receipts";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { defaultEmailDeliveryDeps, deliverEmail, emailSiteUrl } from "./authEmail";
import type { AttemptOutcome } from "./emailDeliveryValidators";
import { sendFailure } from "./emailSender";
import { openWithDeploymentKey } from "./personalData";
import { componentTracker } from "./resendComponent";

/**
 * The address of a booking's own page, from its sealed token. Throws when
 * the token can't be opened (the deployment's key changed), so the email
 * fails rather than goes without its link.
 */
async function bookingUrlFrom(sealed: string) {
  const [token] = await openWithDeploymentKey([{ sealed, what: "bookings.accessToken" }]);
  if (token === null || token === undefined) {
    throw new Error("A booking's access token is unreadable");
  }
  return bookingPageUrl({ siteUrl: emailSiteUrl(), token });
}

/** A booking's facts, and its sealed token for the confirmation's link. */
type LoadedFacts = {
  readonly accessTokenEncrypted: string;
  readonly facts: BookingNotificationContext;
};

/** A booking's facts, as `bookings.bookingEmailContext` answers them; throws when it is gone. */
async function bookingFacts(ctx: ActionCtx, bookingId: Id<"bookings">) {
  const found: FunctionReturnType<typeof internal.bookings.bookingEmailContext> =
    await ctx.runQuery(internal.bookings.bookingEmailContext, { bookingId });
  if (!found) {
    throw new Error("The booking to email is gone");
  }
  const facts: BookingNotificationContext = {
    booking: found.booking,
    course: found.course,
    payment: found.payment,
  };
  const loaded: LoadedFacts = { accessTokenEncrypted: found.accessTokenEncrypted, facts };
  return loaded;
}

/** Renders a receipt from the copy stored on its booking, its seller's number opened. */
async function receiptRender(ctx: ActionCtx, bookingId: Id<"bookings">) {
  const found = await ctx.runQuery(internal.bookings.receiptEmailContext, { bookingId });
  if (!found) {
    throw new Error("The booking has no receipt to email");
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
  return async (envelope: EmailEnvelope) =>
    await renderReceiptEmail(receiptEmailInput(context, envelope));
}

/** An email to try, as `emailDeliveries.pending` answers it. */
type PendingDelivery = {
  readonly bookingId: Id<"bookings">;
  readonly id: Id<"emailDeliveries">;
  readonly kind: BookingEmailKind;
  readonly to: string;
};

/** How to write one of a booking's emails, as of now (the course or settings may have changed). */
async function renderer(
  ctx: ActionCtx,
  delivery: PendingDelivery,
): Promise<(envelope: EmailEnvelope) => Promise<RenderedEmail>> {
  if (delivery.kind === "receipt") {
    return await receiptRender(ctx, delivery.bookingId);
  }
  const loaded = await bookingFacts(ctx, delivery.bookingId);
  if (delivery.kind === "notification") {
    const adminUrl = `${emailSiteUrl()}/admin`;
    return async (envelope) =>
      await renderBookingNotificationEmail(
        notificationEmailInput({ adminUrl, context: loaded.facts }, envelope),
      );
  }
  const bookingUrl = await bookingUrlFrom(loaded.accessTokenEncrypted);
  return async (envelope) =>
    await renderBookingConfirmationEmail(
      confirmationEmailInput({ ...loaded.facts, bookingUrl }, envelope),
    );
}

/**
 * Resend's idempotency key for an email: `<bookingId>:<kind>`, with the
 * delivery's id for a notification (one per admin).
 */
export function idempotencyKey(delivery: PendingDelivery) {
  return delivery.kind === "notification"
    ? `${delivery.bookingId}:notification:${delivery.id}`
    : `${delivery.bookingId}:${delivery.kind}`;
}

/**
 * Makes one attempt to send an email that is still being tried, and says
 * how it went instead of throwing; `null` when it no longer is (sent,
 * given up on, or its booking removed). Records nothing itself: the caller
 * hands the outcome to `emailDeliveries.recordAttempt` (or, for a
 * confirmation whose address Resend won't take, `bookings.start` undoes the
 * booking instead).
 */
export async function attemptDelivery(
  ctx: ActionCtx,
  deliveryId: Id<"emailDeliveries">,
): Promise<AttemptOutcome | null> {
  const delivery: PendingDelivery | null = await ctx.runQuery(internal.emailDeliveries.pending, {
    deliveryId,
  });
  if (!delivery) {
    return null;
  }
  try {
    const sent = await deliverEmail({
      deps: defaultEmailDeliveryDeps(),
      idempotencyKey: idempotencyKey(delivery),
      render: await renderer(ctx, delivery),
      to: delivery.to,
      track: componentTracker(ctx),
    });
    if (sent.via === "log") {
      return { result: "logged" };
    }
    return { emailId: sent.emailId, resendId: sent.resendId, result: "accepted" };
  } catch (error) {
    const failure = sendFailure(error instanceof Error ? error : new Error(String(error)));
    return { failure: failure.kind, reason: failure.reason, result: "failed" };
  }
}

/**
 * One attempt at a booking email, scheduled when it is queued (admin
 * notifications, receipts) and again after each failure that may pass
 * (`emailDeliveries.recordAttempt`). Does nothing for an email no longer
 * being tried, so a repeated run never sends twice.
 */
export const attempt = internalAction({
  args: { deliveryId: v.id("emailDeliveries") },
  handler: async (ctx, args) => {
    const outcome = await attemptDelivery(ctx, args.deliveryId);
    if (outcome !== null) {
      await ctx.runMutation(internal.emailDeliveries.recordAttempt, {
        deliveryId: args.deliveryId,
        outcome,
      });
    }
    return null;
  },
  returns: v.null(),
});
