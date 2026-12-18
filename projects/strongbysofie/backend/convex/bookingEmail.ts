/**
 * The emails a booking sends, each a row of `bookingEmails` whose
 * `bookingEmail` machine (`bookingEmailMachine.ts`) tries it until it goes:
 * this file makes one attempt, and `emailDeliveries.recordAttempt` hands its
 * outcome to the machine, which decides what follows.
 *
 * - when Swish reports it paid, a confirmation to the participant's email
 *   (if they gave one) in their language, with the receipt: their lasting
 *   record, which the booking's page follows live, so a mistyped address
 *   can be fixed there; then, once, a notification to every admin account
 *   (the booking's `adminNotice`);
 * - for an invoiced booking from before Swish payments (legacy), a
 *   confirmation sent again to an address given on its page, and the
 *   receipt when Sofie marks it paid.
 *
 * The facts are formatted by `src/emailInputs.ts` and laid out by
 * `@strongbysofie/email`. No email carries a personnummer or the
 * participant's address. Delivered through `deliverEmail` like the
 * password-reset email (the fake sender on previews and backends marked
 * `EMAIL_SENDER=fake`, Resend elsewhere), each
 * attempt recorded in the Resend component (`resendComponent.ts`) and sent
 * with the idempotency key `<bookingId>:<kind>:<emailId>`, so a retry never
 * sends twice; what the first attempt wrote is kept (sealed), so every retry
 * sends the same.
 */
import {
  renderBookingConfirmationEmail,
  renderBookingNotificationEmail,
  renderReceiptEmail,
} from "@strongbysofie/email";
import type { EmailEnvelope, NotificationConfirmation, RenderedEmail } from "@strongbysofie/email";
import type { FunctionReturnType } from "convex/server";
import { v } from "convex/values";
import { z } from "zod";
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
import type { BookingEmailKind } from "../src/emailDeliveries";
import { openedReceipt } from "../src/receipts";
import type { StoredReceipt } from "../src/receipts";
import { internal } from "./_generated/api";
import type { EmailPayment } from "./bookings";
import type { Id } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { defaultEmailDeliveryDeps, deliverEmail, emailSiteUrl } from "./authEmail";
import type { AttemptOutcome } from "./bookingEmailValidators";
import { sendFailure } from "./emailSender";
import type { SentEmail } from "./emailSender";
import { openWithDeploymentKey, sealWithDeploymentKey } from "./personalData";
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

/** A booking's facts, its sealed token for the confirmation's link, and how it stands. */
type LoadedFacts = {
  readonly accessTokenEncrypted: string;
  /** Where the booking's confirmation is, for the admins' notification; `noEmail` without one. */
  readonly confirmation: NotificationConfirmation | "noEmail";
  readonly facts: BookingNotificationContext;
  readonly payment: EmailPayment;
};

/** A booking's facts, as `bookings.bookingEmailContext` answers them; throws when it is gone. */
async function bookingFacts(ctx: ActionCtx, bookingId: Id<"bookings">) {
  const found: FunctionReturnType<typeof internal.bookings.bookingEmailContext> =
    await ctx.runQuery(internal.bookings.bookingEmailContext, { bookingId });
  if (!found) {
    throw new Error("The booking to email is gone");
  }
  const facts: BookingNotificationContext = { booking: found.booking, course: found.course };
  const loaded: LoadedFacts = {
    accessTokenEncrypted: found.accessTokenEncrypted,
    confirmation: found.confirmationStatus,
    facts,
    payment: found.payment,
  };
  return loaded;
}

/** A stored receipt with its seller's organisation number opened; throws when it can't be. */
async function openReceipt(receipt: StoredReceipt) {
  const [organisationNumber] = await openWithDeploymentKey([
    {
      sealed: receipt.seller.organisationNumberEncrypted,
      what: `receipt ${receipt.number} seller.organisationNumber`,
    },
  ]);
  if (organisationNumber === null || organisationNumber === undefined) {
    throw new Error(`Receipt ${receipt.number} can't be printed: its seller is unreadable`);
  }
  return openedReceipt({ organisationNumber, receipt });
}

/** Renders a receipt from the copy stored on its booking, its seller's number opened. */
async function receiptRender(ctx: ActionCtx, bookingId: Id<"bookings">) {
  const found = await ctx.runQuery(internal.bookings.receiptEmailContext, { bookingId });
  if (!found) {
    throw new Error("The booking has no receipt to email");
  }
  const context: ReceiptEmailContext = {
    bookingUrl: await bookingUrlFrom(found.accessTokenEncrypted),
    calendar: found.calendar,
    locale: found.locale,
    participantName: found.participantName,
    receipt: await openReceipt(found.receipt),
  };
  return async (envelope: EmailEnvelope) =>
    await renderReceiptEmail(receiptEmailInput(context, envelope));
}

/** An email to try, as `emailDeliveries.pending` answers it. */
type PendingDelivery = {
  /** Which try this is, from 1. */
  readonly attempt: number;
  readonly bookingId: Id<"bookings">;
  /** The sealed `RenderedEmail` an earlier attempt wrote; `null` before the first. */
  readonly content: string | null;
  readonly id: Id<"bookingEmails">;
  readonly kind: BookingEmailKind;
  readonly to: string;
};

/** What `emailDeliveries.keepContent` keeps, read back. */
const renderedEmailSchema = z.object({ html: z.string(), subject: z.string(), text: z.string() });

/** How to write one of a booking's emails, as of now (the course or settings may have changed). */
async function renderer(
  ctx: ActionCtx,
  delivery: PendingDelivery,
): Promise<(envelope: EmailEnvelope) => Promise<RenderedEmail>> {
  switch (delivery.kind) {
    case "confirmation": {
      const loaded = await bookingFacts(ctx, delivery.bookingId);
      const bookingUrl = await bookingUrlFrom(loaded.accessTokenEncrypted);
      const stored = loaded.payment;
      if (stored.kind === "unpaid") {
        throw new Error("An unpaid booking has no confirmation to send");
      }
      const payment: BookingEmailContext["payment"] =
        stored.kind === "paid"
          ? { kind: "paid", receipt: await openReceipt(stored.receipt) }
          : stored;
      return async (envelope) =>
        await renderBookingConfirmationEmail(
          confirmationEmailInput({ ...loaded.facts, bookingUrl, payment }, envelope),
        );
    }
    case "notification": {
      const loaded = await bookingFacts(ctx, delivery.bookingId);
      const adminUrl = `${emailSiteUrl()}/admin`;
      return async (envelope) =>
        await renderBookingNotificationEmail(
          notificationEmailInput(
            {
              adminUrl,
              confirmation: loaded.confirmation,
              context: loaded.facts,
            },
            envelope,
          ),
        );
    }
    case "receipt": {
      return await receiptRender(ctx, delivery.bookingId);
    }
    default: {
      const _exhaustive: never = delivery.kind;
      return _exhaustive;
    }
  }
}

/**
 * Resend's idempotency key for an email: `<bookingId>:<kind>:<emailId>`.
 * Each row is one email (one per admin for a notification, a new one for
 * an address given on the booking's page), so a new address is never
 * answered as the old, and every attempt at one row shares its key.
 */
export function idempotencyKey(delivery: Pick<PendingDelivery, "bookingId" | "id" | "kind">) {
  return `${delivery.bookingId}:${delivery.kind}:${delivery.id}`;
}

/**
 * How an attempt writes its email: as an earlier attempt wrote it (kept
 * sealed), or now, kept before it is sent. A retry under the same
 * idempotency key with another body (a notification saying where the
 * confirmation is now, a course edited since) would be refused by Resend
 * (`409 invalid_idempotent_request`), even when the first attempt went.
 */
async function keptRenderer(
  ctx: ActionCtx,
  delivery: PendingDelivery,
): Promise<(envelope: EmailEnvelope) => Promise<RenderedEmail>> {
  if (delivery.content !== null) {
    const [opened] = await openWithDeploymentKey([
      { sealed: delivery.content, what: `bookingEmailContents ${delivery.id}` },
    ]);
    const kept = renderedEmailSchema.safeParse(
      opened === null || opened === undefined ? null : JSON.parse(opened),
    );
    if (kept.success) {
      return async () => kept.data;
    }
  }
  const render = await renderer(ctx, delivery);
  return async (envelope) => {
    const rendered = await render(envelope);
    await ctx.runMutation(internal.emailDeliveries.keepContent, {
      emailId: delivery.id,
      sealed: await sealWithDeploymentKey(JSON.stringify(rendered)),
    });
    return rendered;
  };
}

/** How an attempt went, from what the sender answered or threw. */
async function attemptOutcome(send: () => Promise<SentEmail>): Promise<AttemptOutcome> {
  try {
    const sent = await send();
    if (sent.resendId === null) {
      // Resend always answers an id; without one no webhook could find the email.
      return {
        failure: "payload",
        reason: "Resend's answer had no id, so the email can't be followed",
        result: "failed",
        retryAfterMs: null,
      };
    }
    return { resendId: sent.resendId, result: "accepted" };
  } catch (error) {
    const failure = sendFailure(error instanceof Error ? error : new Error(String(error)));
    return {
      failure: failure.kind,
      reason: failure.reason,
      result: "failed",
      retryAfterMs: failure.retryAfterMs,
    };
  }
}

/**
 * One attempt at a booking email, scheduled by the machine's `attempt` job
 * when it is queued, when its `RETRY_DUE` timer fires, and when an attempt never
 * answered (`ATTEMPT_STALLED`). Sends it as its first attempt wrote it (or writes it now), then hands the
 * outcome to `emailDeliveries.recordAttempt`, never throwing for a failed
 * send. Does nothing for an email no longer `sending` (sent, given up on, or
 * its booking removed), and Resend's idempotency key keeps a repeated run
 * from sending twice.
 */
export const attempt = internalAction({
  args: { deliveryId: v.id("bookingEmails") },
  handler: async (ctx, args) => {
    const delivery: PendingDelivery | null = await ctx.runQuery(internal.emailDeliveries.pending, {
      deliveryId: args.deliveryId,
    });
    if (!delivery) {
      return null;
    }
    const outcome = await attemptOutcome(async () =>
      deliverEmail({
        attempt: delivery.attempt,
        deps: defaultEmailDeliveryDeps(ctx.scheduler),
        idempotencyKey: idempotencyKey(delivery),
        render: await keptRenderer(ctx, delivery),
        to: delivery.to,
        track: componentTracker(ctx),
      }),
    );
    await ctx.runMutation(internal.emailDeliveries.recordAttempt, {
      deliveryId: args.deliveryId,
      outcome,
    });
    return null;
  },
  returns: v.null(),
});
