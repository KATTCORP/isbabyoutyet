/**
 * Resend's webhook (`POST /resend/webhook` on the deployment's
 * `.convex.site`, routed in `http.ts`): delivery news about the emails this
 * deployment sent. The Resend component checks each request against the
 * endpoint's signing secret, `RESEND_WEBHOOK_SECRET` (Svix's scheme), and
 * records the event in its own tables (`handleResendEventWebhook`); then
 * the event moves the booking email's delivery along
 * (`emailDeliveries.recordEvent`), `email.suppressed` too, which the
 * component doesn't know. On previews (`VERCEL_ENV=preview`) and backends
 * marked `EMAIL_SENDER=fake` (local dev), the fake sender's events join
 * that path after the signature check (`receiveFakeEvent`).
 *
 * | Answer | When |
 * | ------ | ---- |
 * | `200`  | A genuine event: recorded, or ignored (an event type or email this deployment doesn't track: Resend's webhooks are per account, so other deployments' emails arrive here too) |
 * | `400`  | Signed, but not JSON |
 * | `401`  | Unsigned, wrongly signed, or older than five minutes |
 * | `503`  | `RESEND_WEBHOOK_SECRET` isn't set on this deployment |
 *
 * Resend retries anything but a `2xx`, so a refused event comes back. A
 * repeated event changes nothing. Refusals are logged at most once a
 * minute per problem, with how many there were (`refusals`), so a flood of
 * forged requests doesn't flood the logs. Logs carry the event type, Resend's id,
 * the booking reference and which email: never an address or the message.
 */
import { isEmailProblem, webhookBody } from "../src/emailDeliveries";
import type { EmailEvent } from "../src/emailDeliveries";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";
import { webhookStatusValidator } from "./bookingEmailValidators";
import { resendComponent } from "./resendComponent";

/** Where Resend posts, on the deployment's HTTP actions URL (`.convex.site`). */
export const RESEND_WEBHOOK_PATH = "/resend/webhook";

function answer(status: number, text: string) {
  return new Response(text, { headers: { "Content-Type": "text/plain" }, status });
}

/** What a recorded event logs: never an address or the message. */
type WebhookLogDetails = {
  readonly changed: boolean;
  readonly email: string;
  readonly reference: string | null;
  readonly resendId: string;
  readonly type: string;
};

/** What {@link refusalLogger} is made with. */
type RefusalLoggerOptions = {
  /** How long after logging a problem the next refusals for it are only counted. */
  readonly intervalMs: number;
  /** Writes the line: the problem, and the refusals since it was last written (this one included). */
  readonly log: (problem: string, refusals: number) => void;
  readonly now: () => number;
};

/**
 * Logs each kind of refusal at most once per `intervalMs`, with how many
 * there were since the last line, so a flood of forged requests doesn't
 * flood the logs.
 */
export function refusalLogger(opts: RefusalLoggerOptions) {
  const logged = new Map<string, { at: number; since: number }>();
  return (problem: string) => {
    const now = opts.now();
    const last = logged.get(problem);
    if (last !== undefined && now >= last.at && now - last.at < opts.intervalMs) {
      last.since++;
      return;
    }
    opts.log(problem, (last?.since ?? 0) + 1);
    logged.set(problem, { at: now, since: 0 });
  };
}

/**
 * This deployment's refusals, once a minute per problem. The count lives in
 * the isolate's memory (Convex reuses one for many requests, but not
 * always), so it thins the log out rather than guaranteeing one line a
 * minute.
 */
const logRefusal = refusalLogger({
  intervalMs: 60_000,
  log: (problem, refusals) => {
    console.warn("email.webhook_refused", { problem, refusals });
  },
  now: () => Date.now(),
});

/**
 * Hands the request to the Resend component, which checks its signature
 * and records the event. Answers why it refused one: `invalid` for a bad
 * signature, `not_json` for a signed body that isn't JSON; `null` when it
 * took it.
 */
async function componentRefusal(ctx: ActionCtx, received: { body: string; request: Request }) {
  const { body, request } = received;
  try {
    await resendComponent().handleResendEventWebhook(
      ctx,
      new Request(request.url, { body, headers: request.headers, method: "POST" }),
    );
    return null;
  } catch (error) {
    if (error instanceof Error && error.name === "WebhookVerificationError") {
      logRefusal(error.message);
      return "invalid";
    }
    if (error instanceof SyntaxError) {
      return "not_json";
    }
    // The component's own failure (a bug, or Convex's), never the event's text.
    throw error;
  }
}

/** The webhook endpoint's handler; `http.ts` wraps it in `httpAction`. */
export async function handleResendWebhook(ctx: ActionCtx, request: Request): Promise<Response> {
  if (!env.RESEND_WEBHOOK_SECRET) {
    console.error("email.webhook_not_configured");
    return answer(503, "RESEND_WEBHOOK_SECRET is not set");
  }
  const body = await request.text();
  const refused = await componentRefusal(ctx, { body, request });
  if (refused === "invalid") {
    return answer(401, "Invalid signature");
  }
  const parsed = webhookBody(body);
  if (refused === "not_json" || parsed.kind === "not_json") {
    return answer(400, "Not JSON");
  }
  if (parsed.kind === "ignored") {
    return answer(200, "Ignored");
  }
  return (await recordWebhookEvent(ctx, parsed.event)) === "parked"
    ? answer(200, "Parked")
    : answer(200, "Recorded");
}

/**
 * A checked event, from here on the same for Resend's webhook and the fake
 * sender's: sent to its email's machine (`emailDeliveries.recordEvent`) and
 * logged. Answers `parked` for an id no email of ours has yet.
 */
async function recordWebhookEvent(ctx: ActionCtx, event: EmailEvent) {
  const recorded = await ctx.runMutation(internal.emailDeliveries.recordEvent, {
    problem: event.problem,
    resendId: event.resendId,
    status: event.status,
    statusAt: event.statusAt,
  });
  if (recorded === "parked") {
    // No email of ours has this id yet: kept for the attempt that records it, or another sender's.
    console.log("email.webhook_parked", { resendId: event.resendId, type: event.type });
    return "parked";
  }
  const details: WebhookLogDetails = {
    changed: recorded.changed,
    email: recorded.kind,
    reference: recorded.reference,
    resendId: event.resendId,
    type: event.type,
  };
  if (isEmailProblem(event.status)) {
    // Sofie sees it on /admin; this is for whoever reads the logs.
    console.error("booking.email_not_delivered", details);
  } else {
    console.log("email.webhook_event", details);
  }
  return "recorded";
}

/**
 * The fake sender's webhook events (`fakeEmailSender.ts`, scheduled when it
 * takes a message on a preview, `VERCEL_ENV=preview`, or a backend marked
 * `EMAIL_SENDER=fake`, local dev): the path a genuine event takes once its
 * signature is checked, timed now.
 */
export const receiveFakeEvent = internalAction({
  args: {
    problem: v.union(v.string(), v.null()),
    resendId: v.string(),
    status: webhookStatusValidator,
  },
  handler: async (ctx, args) => {
    await recordWebhookEvent(ctx, { ...args, statusAt: Date.now(), type: `email.${args.status}` });
    return null;
  },
  returns: v.null(),
});
