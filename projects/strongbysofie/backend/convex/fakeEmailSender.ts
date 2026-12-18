/**
 * The fake email sender: Vercel previews, local backends and tests send
 * through it (`resolveEmailSender` in `authEmail.ts`), behind the same
 * {@link EmailSender} port as Resend. It never calls Resend and needs no
 * key. It logs the message (`email.fake_delivery`, links on their own
 * lines), answers a made-up Resend id (`fake_<uuid>`, the same for a
 * repeated send under one idempotency key), and schedules the
 * webhook events Resend would send for it into the webhook's own path after
 * the signature check (`resendWebhook.receiveFakeEvent`). So the machine,
 * admin and the booking's page see what they would for a real email.
 *
 * What happens follows the recipient's address: the test addresses in
 * `src/testAddresses.ts` (a bounce, a delay, a complaint, a refused address,
 * a failed first try, silence); any other address is delivered.
 */
import type { Scheduler } from "convex/server";
import { testAddressCase } from "../src/testAddresses";
import { internal } from "./_generated/api";
import { EmailRefusedError, EmailUnreachableError } from "./emailSender";
import type { EmailMessage, EmailSender } from "./emailSender";

export type FakeEmailSenderOptions = {
  readonly log: (message: string, details: EmailMessage) => void;
  /** Schedules the webhook events; `null` sends none (where no action runs it). */
  readonly scheduler: Pick<Scheduler, "runAfter"> | null;
};

export function createFakeEmailSender(opts: FakeEmailSenderOptions): EmailSender {
  return {
    async send(message) {
      const testCase = testAddressCase(message.to);
      if (testCase.send === "refused") {
        // What Resend answers an address it won't take: a `recipient` failure.
        throw new EmailRefusedError({
          reason: {
            message: "Invalid `to` field (a test address that is always refused).",
            name: "validation_error",
          },
          retryAfterMs: null,
          status: 422,
        });
      }
      // Only a message that is retried (it has an idempotency key) fails its first try.
      if (
        testCase.send === "fails_once" &&
        message.idempotencyKey !== null &&
        message.attempt === 1
      ) {
        const timeout = new Error("A test address whose first try times out");
        timeout.name = "TimeoutError";
        throw new EmailUnreachableError(timeout);
      }
      opts.log("email.fake_delivery", message);
      // Like Resend, a repeated send under the same idempotency key answers the same id: a
      // UUID-shaped SHA-256 of the key. Without a key, every send is its own.
      let resendId = `fake_${crypto.randomUUID()}`;
      if (message.idempotencyKey !== null) {
        const digest = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(message.idempotencyKey),
        );
        const hex = Array.from(new Uint8Array(digest).slice(0, 16), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        resendId = `fake_${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }
      for (const event of testCase.events) {
        await opts.scheduler?.runAfter(event.afterMs, internal.resendWebhook.receiveFakeEvent, {
          problem: event.problem,
          resendId,
          status: event.status,
        });
      }
      return { emailId: null, resendId };
    },
  };
}
