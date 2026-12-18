/**
 * The official Convex Resend component (`@convex-dev/resend`, mounted in
 * `convex.config.ts`): the ledger of every booking email Resend was asked
 * to send, and the checking and recording of Resend's signed webhook
 * events.
 *
 * Every attempt goes through `sendEmailManually`, which writes the email in
 * the component's `emails` table and then runs our own send (`emailSender.ts`),
 * marking it `sent` with Resend's id, or `failed` with our (address-free)
 * reason. Its queue (`sendEmail`) isn't used: it calls back on no failure,
 * shows no attempt count, backs off on a fixed schedule and fails a whole
 * batch for one bad message, so retrying is the `bookingEmail` machine's
 * (`bookingEmailMachine.ts`).
 * The backend README's Emails section says more.
 */
import { Resend } from "@convex-dev/resend";
import type { EmailMessage, SentEmail } from "./emailSender";
import { components } from "./_generated/api";
import { v } from "convex/values";
import { env, internalMutation } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";

/** The component, with this deployment's Resend key and webhook secret. */
export function resendComponent() {
  return new Resend(components.resend, {
    apiKey: env.RESEND_API_KEY ?? "",
    // Its test mode allows only Resend's test addresses. Previews already
    // send only to those (`deliveredMessage`), and local backends never
    // reach the component.
    testMode: false,
    webhookSecret: env.RESEND_WEBHOOK_SECRET ?? "",
  });
}

/**
 * Runs a send inside the component's ledger (`deliverEmail`'s `track`):
 * the email is written there first, then marked sent or failed. A failed
 * send's error is thrown on unchanged, so its kind still decides what
 * follows (`sendFailure`).
 */
export type EmailTracker = (
  message: EmailMessage,
  send: () => Promise<SentEmail>,
) => Promise<SentEmail>;

/** {@link EmailTracker} through the Resend component, for an action. */
export function componentTracker(ctx: ActionCtx): EmailTracker {
  return async (message, send) => {
    const answers: Array<SentEmail> = [];
    const emailId = await resendComponent().sendEmailManually(
      ctx,
      {
        from: `${message.from.name} <${message.from.address}>`,
        subject: message.subject,
        to: message.to,
      },
      async () => {
        const sent = await send();
        answers.push(sent);
        // Resend always answers an id; an answer without one is still a send it took.
        return sent.resendId ?? "";
      },
    );
    // `sendEmailManually` only returns once the send above has answered.
    const sent: SentEmail = { emailId, resendId: answers[0]?.resendId ?? null, via: "resend" };
    return sent;
  };
}

/** How long the component keeps an email it has heard the end of (delivered, bounced, …). */
const FINALIZED_RETENTION_MS = 30 * 24 * 60 * 60_000;

/** How long it keeps any other (no webhook ever finished it, e.g. on a preview). */
const ABANDONED_RETENTION_MS = 60 * 24 * 60 * 60_000;

/**
 * Daily (`crons.ts`): deletes the component's copies of old emails, as its
 * README asks of the app. Admin reads `bookingEmails`, which stays.
 */
export const pruneOldEmails = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupOldEmails, {
      olderThan: FINALIZED_RETENTION_MS,
    });
    await ctx.scheduler.runAfter(0, components.resend.lib.cleanupAbandonedEmails, {
      olderThan: ABANDONED_RETENTION_MS,
    });
    return null;
  },
  returns: v.null(),
});
