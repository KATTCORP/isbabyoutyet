import { z } from "zod";

/**
 * Where each email a booking sent stands (`bookingEmails` table): what the
 * sender answered, then what Resend's webhooks report. Shared with the web
 * app, which words each status for Sofie.
 */

/**
 * Which of a booking's emails: the participant's confirmation, receipt, or
 * "you're in for free" (`free`, instead of a receipt), or an admin's notification.
 */
export const BOOKING_EMAIL_KINDS = ["confirmation", "notification", "receipt", "free"] as const;

export type BookingEmailKind = (typeof BOOKING_EMAIL_KINDS)[number];

/**
 * - `sending`: written down, its first attempt not yet made.
 * - `retrying`: an attempt failed for a reason that may pass (Resend busy,
 *   down or unreachable); the next is due after a wait
 *   ({@link retryDelayMs}).
 * - `logged`: a local backend printed it, before the fake sender; nothing
 *   was sent, and no new email ends here.
 * - `rejected`: Resend refused it for good (the address, our API key or
 *   domain, or a bug of ours), so it isn't tried again by itself; an admin
 *   may ask for it again once ours is fixed.
 * - `gave_up`: every one of its {@link EMAIL_MAX_ATTEMPTS} attempts failed.
 * - `accepted`: Resend took it; nothing heard since (previews and
 *   deployments without a webhook stay here).
 * - The rest are Resend's webhook events: `sent`, `delivery_delayed`,
 *   `delivered`, `bounced`, `complained`, `failed`, `suppressed`.
 * - `replaced`: the participant gave another address while it was still
 *   being tried; a new confirmation went to that one instead.
 * - `stopped`: its booking was cancelled while it was still being tried.
 * - `silent`: Resend took it, but no webhook said more within a couple of
 *   minutes (a broken one in production, or a `+silent` test address off
 *   production): sent, as far as anyone knows. A later event still moves it along.
 *
 * Each is a state of the `bookingEmail` machine
 * (`convex/bookingEmailMachine.ts`), which decides which may follow which.
 */
export const EMAIL_DELIVERY_STATUSES = [
  "sending",
  "retrying",
  "logged",
  "rejected",
  "gave_up",
  "accepted",
  "sent",
  "delivery_delayed",
  "delivered",
  "bounced",
  "complained",
  "failed",
  "suppressed",
  "replaced",
  "silent",
  "stopped",
] as const;

export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

/**
 * Where a booking's confirmation stands, as the booking form and the
 * booking's page word it for the participant (`confirmationPhase` in
 * `convex/emailDeliveries.ts`): `sending` (its try not answered yet),
 * `accepted` (Resend took it, waiting for delivery), `retrying` (a try
 * failed, or Resend reports a delay), `sent` (Resend took it and no
 * webhook said more: sent, as far as anyone knows), `delivered` (or
 * logged, by a local backend before the fake sender), `undelivered` (it didn't arrive: the page
 * offers to fix the address).
 */
export type ConfirmationPhase =
  | "accepted"
  | "delivered"
  | "retrying"
  | "sending"
  | "sent"
  | "undelivered"
  // Not sent, for a reason that isn't the address (our setup or our bug, or Resend
  // down for every try): an admin tries again; the page says it comes as soon as it can.
  | "held"
  // A booking from before confirmations were rows: nothing is known of its email.
  | "unknown";

/** The statuses that mean the email didn't reach its reader: Sofie should get in touch another way. */
export const EMAIL_PROBLEM_STATUSES = [
  "bounced",
  "complained",
  "failed",
  "gave_up",
  "rejected",
  "suppressed",
] as const satisfies ReadonlyArray<EmailDeliveryStatus>;

export type EmailProblemStatus = (typeof EMAIL_PROBLEM_STATUSES)[number];

export function isEmailProblem(status: EmailDeliveryStatus): status is EmailProblemStatus {
  return EMAIL_PROBLEM_STATUSES.some((problem) => problem === status);
}

/** The statuses a Resend webhook event sets, by its `type`. Other events (opened, clicked, …) are ignored. */
const STATUS_BY_EVENT = {
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.delivered": "delivered",
  "email.delivery_delayed": "delivery_delayed",
  "email.failed": "failed",
  "email.sent": "sent",
  "email.suppressed": "suppressed",
} as const satisfies Record<string, EmailDeliveryStatus>;

/** The Resend events the webhook subscribes to, and the endpoint understands. */
export const RESEND_WEBHOOK_EVENTS = Object.keys(STATUS_BY_EVENT);

function isWebhookEventType(type: string): type is keyof typeof STATUS_BY_EVENT {
  return type in STATUS_BY_EVENT;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** How many times an email is tried before it is given up on: "försöker igen (3/12)". */
export const EMAIL_MAX_ATTEMPTS = 12;

/** Whether an email whose attempt number `attempts` just failed may make another. */
export function hasTriesLeft(attempts: number) {
  return attempts < EMAIL_MAX_ATTEMPTS;
}

/** An exponential backoff: the first wait's ceiling, doubled after each attempt up to `capMs`. */
type Backoff = {
  readonly baseMs: number;
  readonly capMs: number;
};

/**
 * The backoff after a failure that may pass (Resend busy, down or
 * unreachable): the first wait's ceiling, doubled after each attempt up to
 * the cap. With {@link EMAIL_MAX_ATTEMPTS} the ceilings are 1, 2, 4, … 256
 * minutes, then 6 h, 6 h: at worst 20½ hours in all, inside Resend's
 * 24-hour idempotency window.
 */
export const BACKOFF: Backoff = { baseMs: MINUTE, capMs: 6 * HOUR };

/** The longest wait after failed attempt `attempts`: `min(cap, base × 2^(attempts − 1))`. */
export function backoffCeilingMs(attempts: number) {
  return Math.min(BACKOFF.capMs, BACKOFF.baseMs * 2 ** (attempts - 1));
}

/**
 * How long to wait after a failed attempt before the next: exponential
 * backoff with full jitter, a random wait between 0 and
 * {@link backoffCeilingMs}, so emails that failed together (Resend down for
 * everyone) don't all come back at once. When Resend said how long to wait
 * (`Retry-After`, on a 429), it waits at least that, up to the ceiling:
 * so with or without one, every email is given up on within Resend's
 * 24-hour idempotency window, where its key still guards a retry. The
 * `bookingEmail` machine's `retryLater` effect
 * (`convex/bookingEmailMachine.ts`) calls it with `Math.random()`.
 */
export function retryDelayMs(opts: {
  /** Attempts made so far, the failed one included (1 after the first). */
  readonly attempts: number;
  /** A number in [0, 1): the jitter. */
  readonly random: number;
  /** Resend's `Retry-After`, in ms; `null` when it gave none. */
  readonly retryAfterMs: number | null;
}) {
  const ceiling = backoffCeilingMs(opts.attempts);
  const jittered = Math.floor(opts.random * ceiling);
  // Resend's `Retry-After`, up to the try's ceiling: the waits then never add up past the
  // worst case below, inside Resend's 24-hour idempotency window.
  return Math.max(Math.min(opts.retryAfterMs ?? 0, ceiling), jittered);
}

/** The most characters of Resend's explanation kept with a delivery. */
export const PROBLEM_MAX_LENGTH = 500;

/** The statuses a webhook event reports. */
export type WebhookEventStatus = (typeof STATUS_BY_EVENT)[keyof typeof STATUS_BY_EVENT];

/** One webhook event, as much as a delivery records. */
export type EmailEvent = {
  /** Resend's explanation for a bounce or failure (`Permanent/General: …`), or `null`. */
  readonly problem: string | null;
  /** Resend's id of the email (`data.email_id`), as its send answered it. */
  readonly resendId: string;
  /** The status it reports. */
  readonly status: WebhookEventStatus;
  /** When Resend saw it (ms; `0` when the body didn't say). */
  readonly statusAt: number;
  /** The event's `type`, e.g. `email.bounced`. */
  readonly type: string;
};

/** Resend's explanation of a bounce (`data.bounce`), as its webhook sends it. */
const bounceSchema = z.object({
  message: z.string().nullish(),
  subType: z.string().nullish(),
  type: z.string().nullish(),
});

/**
 * The part of a Resend webhook body this records: its type, when, the
 * email's id and Resend's explanation. Addresses and the subject are left
 * out. https://resend.com/docs/webhooks/emails/bounced
 */
const webhookBodySchema = z.object({
  created_at: z.string().nullish(),
  data: z.object({
    bounce: bounceSchema.nullish(),
    email_id: z.string().trim().min(1),
    failed: z.object({ reason: z.string().nullish() }).nullish(),
  }),
  type: z.string(),
});

type WebhookData = z.infer<typeof webhookBodySchema>["data"];

/** "Permanent/General: The recipient's mail server rejected it", from `data.bounce` or `data.failed`. */
function problemOf(data: WebhookData) {
  const kind = [data.bounce?.type, data.bounce?.subType].filter(Boolean).join("/");
  const message = data.bounce?.message ?? data.failed?.reason ?? null;
  const problem = [kind, message].filter(Boolean).join(": ").trim();
  return problem === "" ? null : problem.slice(0, PROBLEM_MAX_LENGTH);
}

/** What a webhook body says: an event to record, one to ignore, or not JSON at all. */
export type WebhookBody =
  | { readonly event: EmailEvent; readonly kind: "event" }
  | { readonly kind: "ignored" }
  | { readonly kind: "not_json" };

function parsedJson(raw: string): { json: unknown } | null {
  try {
    return { json: JSON.parse(raw) };
  } catch {
    return null;
  }
}

/**
 * What a webhook's raw body reports: an email event this records, or
 * `ignored` for anything else (another event type, a body without an
 * email id). Keeps only the id, the status, when, and Resend's
 * explanation: never the addresses or the subject.
 */
export function webhookBody(raw: string): WebhookBody {
  const parsed = parsedJson(raw);
  if (parsed === null) {
    return { kind: "not_json" };
  }
  const body = webhookBodySchema.safeParse(parsed.json);
  if (!body.success || !isWebhookEventType(body.data.type)) {
    return { kind: "ignored" };
  }
  const at = Date.parse(body.data.created_at ?? "");
  return {
    event: {
      problem: problemOf(body.data.data),
      resendId: body.data.data.email_id,
      status: STATUS_BY_EVENT[body.data.type],
      statusAt: Number.isNaN(at) ? 0 : at,
      type: body.data.type,
    },
    kind: "event",
  };
}
