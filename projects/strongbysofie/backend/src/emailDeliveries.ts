import { z } from "zod";

/**
 * Where each email a booking sent stands (`emailDeliveries` table): what the
 * sender answered, then what Resend's webhooks report. Shared with the web
 * app, which words each status for Sofie.
 */

/** Which of a booking's emails: the participant's confirmation or receipt, or an admin's notification. */
export const BOOKING_EMAIL_KINDS = ["confirmation", "notification", "receipt"] as const;

export type BookingEmailKind = (typeof BOOKING_EMAIL_KINDS)[number];

/**
 * - `sending`: written down, its first attempt not yet made.
 * - `retrying`: an attempt failed for a reason that may pass (Resend busy
 *   or down, our API key or domain); the next is scheduled
 *   ({@link afterFailure}).
 * - `logged`: a local backend printed it; nothing was sent.
 * - `rejected`: Resend refused it for good (the address, or a bug of ours),
 *   so it isn't tried again. A confirmation whose address `bookings.start`
 *   found refused undoes its booking instead.
 * - `gave_up`: every one of its {@link EMAIL_MAX_ATTEMPTS} attempts failed.
 * - `accepted`: Resend took it; nothing heard since (previews and
 *   deployments without a webhook stay here).
 * - The rest are Resend's webhook events: `sent`, `delivery_delayed`,
 *   `delivered`, `bounced`, `complained`, `failed`, `suppressed`.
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
] as const;

export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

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

/**
 * How far along an email is. Webhooks may arrive late or twice, so a status
 * only replaces one of a lower rank (or the same rank, for a later event):
 * a late `email.sent` never hides `delivered`, and a bounce stays a bounce.
 */
const RANK = {
  accepted: 1,
  bounced: 4,
  complained: 4,
  delivered: 3,
  delivery_delayed: 2,
  failed: 4,
  gave_up: 0,
  logged: 0,
  rejected: 0,
  retrying: 0,
  sending: 0,
  sent: 1,
  suppressed: 4,
} as const satisfies Record<EmailDeliveryStatus, number>;

/** Where a delivery stands now. */
export type DeliveryState = {
  readonly status: EmailDeliveryStatus;
  /** When it got that status (ms). */
  readonly statusAt: number;
};

/** Whether `next` should replace `current`. Applying the same event again changes nothing. */
export function supersedes(next: DeliveryState, current: DeliveryState) {
  const rank = RANK[next.status] - RANK[current.status];
  return rank > 0 || (rank === 0 && next.statusAt > current.statusAt);
}

/** The statuses of an email still being tried: the ones an attempt may move along. */
export function isPendingDelivery(status: EmailDeliveryStatus) {
  return status === "sending" || status === "retrying";
}

/** How many times an email is tried before it is given up on: about a day of trying. */
export const EMAIL_MAX_ATTEMPTS = 8;

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/**
 * The wait after each failed attempt (the first entry after the first
 * attempt) while Resend is busy, down or unreachable: about 22 hours in all.
 */
export const RETRY_DELAYS_MS = [
  30 * SECOND,
  2 * MINUTE,
  10 * MINUTE,
  HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
] as const;

/**
 * The same after a failure of our setup (API key, domain): slower, because
 * someone has to fix it first, but still about a day, so the email goes once
 * they have.
 */
export const CONFIG_RETRY_DELAYS_MS = [
  10 * MINUTE,
  30 * MINUTE,
  HOUR,
  2 * HOUR,
  4 * HOUR,
  8 * HOUR,
  8 * HOUR,
] as const;

/** Why an attempt failed (`SendFailureKind` in `convex/emailSender.ts`). */
export type FailureKind = "config" | "payload" | "recipient" | "transient";

/** What becomes of an email after a failed attempt. */
export type AfterFailure =
  | { readonly retryInMs: number; readonly status: "retrying" }
  | { readonly status: "gave_up" }
  | { readonly status: "rejected" };

/**
 * What becomes of an email whose attempt number `attempts` failed: tried
 * again after the next wait of its schedule, given up on after
 * {@link EMAIL_MAX_ATTEMPTS}, or refused for good when trying again
 * can't help (the address, or a bug of ours).
 */
export function afterFailure(opts: { attempts: number; kind: FailureKind }): AfterFailure {
  if (opts.kind === "recipient" || opts.kind === "payload") {
    return { status: "rejected" };
  }
  const delays = opts.kind === "config" ? CONFIG_RETRY_DELAYS_MS : RETRY_DELAYS_MS;
  const delay = delays[opts.attempts - 1];
  if (opts.attempts >= EMAIL_MAX_ATTEMPTS || delay === undefined) {
    return { status: "gave_up" };
  }
  return { retryInMs: delay, status: "retrying" };
}

/** The most characters of Resend's explanation kept with a delivery. */
export const PROBLEM_MAX_LENGTH = 500;

/** One webhook event, as much as a delivery records. */
export type EmailEvent = DeliveryState & {
  /** Resend's explanation for a bounce or failure (`Permanent/General: …`), or `null`. */
  readonly problem: string | null;
  /** Resend's id of the email (`data.email_id`), as its send answered it. */
  readonly resendId: string;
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
