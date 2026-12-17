/**
 * Where each email a booking sent stands (`emailDeliveries` table): what the
 * sender answered, then what Resend's webhooks report. Shared with the web
 * app, which words each status for Sofie.
 */

/** Which of a booking's emails: the participant's confirmation or receipt, or an admin's notification. */
export const BOOKING_EMAIL_KINDS = ["confirmation", "notification", "receipt"] as const;

export type BookingEmailKind = (typeof BOOKING_EMAIL_KINDS)[number];

/**
 * - `logged`: a local backend printed it; nothing was sent.
 * - `rejected`: Resend refused it when it was sent (only admin
 *   notifications and receipts are kept like this: a refused confirmation
 *   undoes its booking).
 * - `accepted`: Resend took it; nothing heard since (previews and
 *   deployments without a webhook stay here).
 * - The rest are Resend's webhook events: `sent`, `delivery_delayed`,
 *   `delivered`, `bounced`, `complained`, `failed`, `suppressed`.
 */
export const EMAIL_DELIVERY_STATUSES = [
  "logged",
  "rejected",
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
  logged: 0,
  rejected: 0,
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

function record(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return Object.fromEntries(Object.entries(value));
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** "Permanent/General: The recipient's mail server rejected it", from `data.bounce` or `data.failed`. */
function problemOf(data: Record<string, unknown>) {
  const bounce = record(data.bounce);
  const failed = record(data.failed);
  const kind = bounce ? [text(bounce.type), text(bounce.subType)].filter(Boolean).join("/") : "";
  const message = text(bounce?.message) ?? text(failed?.reason);
  const problem = [kind || null, message].filter(Boolean).join(": ");
  return problem === "" ? null : problem.slice(0, PROBLEM_MAX_LENGTH);
}

/**
 * The event a webhook body reports, or `null` for one this endpoint doesn't
 * record (another event type, or not an email event at all). Keeps only the
 * id, the status, when, and Resend's explanation: never the addresses or the
 * subject.
 */
export function emailEventFromWebhook(body: unknown): EmailEvent | null {
  const event = record(body);
  const data = record(event?.data);
  const type = text(event?.type);
  const resendId = text(data?.email_id);
  if (!event || !data || type === null || resendId === null || !isWebhookEventType(type)) {
    return null;
  }
  const at = Date.parse(text(event.created_at) ?? "");
  return {
    problem: problemOf(data),
    resendId,
    status: STATUS_BY_EVENT[type],
    statusAt: Number.isNaN(at) ? 0 : at,
    type,
  };
}
