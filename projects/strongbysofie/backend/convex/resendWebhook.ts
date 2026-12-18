/**
 * Resend's webhook (`POST /resend/webhook` on the deployment's
 * `.convex.site`, routed in `http.ts`): delivery news about the emails this
 * deployment sent. Each request is checked against the endpoint's signing
 * secret, `RESEND_WEBHOOK_SECRET` (`src/webhookSignature.ts`), before
 * anything is read; then the event moves its email's delivery along
 * (`emailDeliveries.recordEvent`).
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
import { webhookSignatureProblem } from "../src/webhookSignature";
import { internal } from "./_generated/api";
import { env } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";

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

/** The webhook endpoint's handler; `http.ts` wraps it in `httpAction`. */
export async function handleResendWebhook(
  ctx: Pick<ActionCtx, "runMutation">,
  request: Request,
): Promise<Response> {
  const secret = env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    console.error("email.webhook_not_configured");
    return answer(503, "RESEND_WEBHOOK_SECRET is not set");
  }
  const body = await request.text();
  const now = Date.now();
  const problem = await webhookSignatureProblem({
    body,
    headers: {
      id: request.headers.get("svix-id"),
      signature: request.headers.get("svix-signature"),
      timestamp: request.headers.get("svix-timestamp"),
    },
    now,
    secret,
  });
  if (problem !== null) {
    logRefusal(problem);
    return answer(401, "Invalid signature");
  }
  const parsed = webhookBody(body);
  if (parsed.kind === "not_json") {
    return answer(400, "Not JSON");
  }
  if (parsed.kind === "ignored") {
    return answer(200, "Ignored");
  }
  const event = parsed.event;
  const recorded = await ctx.runMutation(internal.emailDeliveries.recordEvent, {
    problem: event.problem,
    resendId: event.resendId,
    status: event.status,
    statusAt: event.statusAt,
  });
  if (recorded === null) {
    return answer(200, "Not a booking's email");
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
  return answer(200, "Recorded");
}
