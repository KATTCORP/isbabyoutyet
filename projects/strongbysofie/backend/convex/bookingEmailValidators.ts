/**
 * The shape of a booking's emails in the database, for `schema.ts` and the
 * code around the `bookingEmail` machine (`bookingEmailMachine.ts`). Kept
 * apart from the machine, which imports the schema.
 */
import { v } from "convex/values";
import type { Infer, PropertyValidators } from "convex/values";
import {
  BOOKING_EMAIL_KINDS,
  EMAIL_DELIVERY_STATUSES,
  EMAIL_PROBLEM_STATUSES,
} from "../src/emailDeliveries";
import type { ConfirmationPhase } from "../src/emailDeliveries";

export const bookingEmailKindValidator = v.union(
  ...BOOKING_EMAIL_KINDS.map((kind) => v.literal(kind)),
);

export const emailDeliveryStatusValidator = v.union(
  ...EMAIL_DELIVERY_STATUSES.map((status) => v.literal(status)),
);

/** The statuses that mean an email didn't arrive (`EMAIL_PROBLEM_STATUSES`). */
export const emailDeliveryProblemStatusValidator = v.union(
  ...EMAIL_PROBLEM_STATUSES.map((status) => v.literal(status)),
);

/** Why an attempt failed (`SendFailureKind` in `emailSender.ts`). */
export const failureKindValidator = v.union(
  v.literal("config"),
  v.literal("payload"),
  v.literal("recipient"),
  v.literal("transient"),
);

/** What every state carries: how many attempts it has made, the 3 of "försöker igen (3/12)". */
const attempts = v.number();

/** When it got to this state (ms): the attempt or its answer, or the webhook event's `created_at`. */
const at = v.number();

/** What every state after Resend accepted the email carries: Resend's id, which its webhooks name. */
const named = { at, attempts, resendId: v.string() } satisfies PropertyValidators;

/** When an admin marked it handled ("Markera som klart"); `null` until then. */
const handledAt = v.union(v.number(), v.null());

/** What a state that means the email didn't arrive after Resend took it carries. */
const trouble = {
  ...named,
  handledAt,
  /** Resend's explanation of the bounce or failure; `null` when it gave none. */
  problem: v.union(v.string(), v.null()),
} satisfies PropertyValidators;

/**
 * Where one email stands: the `bookingEmail` machine's state, one member per
 * status (`EMAIL_DELIVERY_STATUSES`), each holding only its own data. Only
 * the machine writes it. Resend's id exists from `accepted` on, so it is in
 * those states only, never `null`.
 */
export const bookingEmailStateValidator = v.union(
  /** An attempt is being made. `staleAt`: the `ATTEMPT_STALLED` timer, should it never answer. */
  v.object({ at, attempts, kind: v.literal("sending"), staleAt: v.number() }),
  /** An attempt failed for a reason that may pass. `nextAt`: the `RETRY_DUE` timer. */
  v.object({
    at,
    attempts,
    kind: v.literal("retrying"),
    lastProblem: v.string(),
    nextAt: v.number(),
  }),
  v.object({ at, attempts, kind: v.literal("logged") }),
  v.object({
    at,
    attempts,
    handledAt,
    /** Whose to fix: the address (`recipient`), our setup (`config`) or our email (`payload`). */
    failure: v.union(v.literal("config"), v.literal("payload"), v.literal("recipient")),
    kind: v.literal("rejected"),
    /** Why Resend refused it, or why it couldn't be written. */
    problem: v.string(),
  }),
  v.object({
    at,
    attempts,
    handledAt,
    kind: v.literal("gave_up"),
    /** Why the last attempt failed. */
    lastProblem: v.string(),
  }),
  /** `quietAt`: the `WEBHOOK_SILENT` timer, should no webhook ever say what became of it. */
  v.object({ ...named, kind: v.literal("accepted"), quietAt: v.number() }),
  v.object({ ...named, kind: v.literal("sent"), quietAt: v.number() }),
  /** Resend took it, but no webhook said more within `SILENT_AFTER_MS`: sent, as far as we know. */
  v.object({ ...named, kind: v.literal("silent") }),
  v.object({ ...named, kind: v.literal("delivery_delayed") }),
  v.object({ ...named, kind: v.literal("delivered") }),
  v.object({ ...trouble, kind: v.literal("bounced") }),
  v.object({ ...trouble, kind: v.literal("complained") }),
  v.object({ ...trouble, kind: v.literal("failed") }),
  v.object({ ...trouble, kind: v.literal("suppressed") }),
  /** Another address was given while it was being tried; a new confirmation went there. */
  v.object({ at, attempts, kind: v.literal("replaced") }),
  /** Its booking was cancelled while it was being tried: it stops. */
  v.object({ at, attempts, kind: v.literal("stopped") }),
);

export type BookingEmailState = Infer<typeof bookingEmailStateValidator>;

/** A row of `bookingEmails`: which email of which booking, to whom, and its machine's state. */
export const bookingEmailFieldsValidator = v.object({
  bookingId: v.id("bookings"),
  kind: bookingEmailKindValidator,
  state: bookingEmailStateValidator,
  /** Who it was for (on a preview Resend got the test inbox instead). */
  to: v.string(),
});

/**
 * A row of `emailDeliveries`, the table before `bookingEmails`: nothing
 * reads or writes it, and every deploy empties it
 * (`emailDeliveries.deleteLegacyDeliveries`). Kept only so Convex accepts
 * the deploy while production still has rows; a follow-up drops it.
 */
export const legacyEmailDeliveryFieldsValidator = v.object({
  bookingId: v.id("bookings"),
  dismissedAt: v.union(v.number(), v.null()),
  kind: bookingEmailKindValidator,
  problem: v.union(v.string(), v.null()),
  resendId: v.union(v.string(), v.null()),
  status: emailDeliveryStatusValidator,
  statusAt: v.number(),
  to: v.string(),
});

/** How a booking's email stands, as admins see it. */
export const bookingEmailStatusValidator = v.object({
  /** Attempts made so far: the 3 of "försöker igen (3/12)". */
  attempts: v.number(),
  kind: bookingEmailKindValidator,
  problem: v.union(v.string(), v.null()),
  status: emailDeliveryStatusValidator,
  statusAt: v.number(),
  to: v.string(),
});

export type BookingEmailStatus = Infer<typeof bookingEmailStatusValidator>;

/** How one attempt to send an email ended (`bookingEmail.ts`). */
export const attemptOutcomeValidator = v.union(
  v.object({ result: v.literal("logged") }),
  v.object({ resendId: v.string(), result: v.literal("accepted") }),
  v.object({
    failure: failureKindValidator,
    reason: v.string(),
    result: v.literal("failed"),
    /** Resend's `Retry-After` in ms, when it gave one (a 429). */
    retryAfterMs: v.union(v.number(), v.null()),
  }),
);

export type AttemptOutcome = Infer<typeof attemptOutcomeValidator>;

/** Where a confirmation stands, for the participant (`ConfirmationPhase`). */
export function confirmationPhase(state: BookingEmailState): ConfirmationPhase {
  switch (state.kind) {
    case "sending":
      return "sending";
    case "accepted":
    case "sent":
      return "accepted";
    case "retrying":
    case "delivery_delayed":
      return "retrying";
    // A complaint means it arrived (and was marked as spam): the participant has it.
    case "complained":
    case "delivered":
    case "logged":
      return "delivered";
    case "silent":
      return "sent";
    // A replaced one never answers for a booking: the newer confirmation does.
    case "replaced":
      return "sending";
    // The address: the participant can fix it.
    case "bounced":
    case "suppressed":
      return "undelivered";
    case "rejected":
      return state.failure === "recipient" ? "undelivered" : "held";
    // Not the address's fault (our setup, our bug, Resend's own failure, every try spent, or
    // the booking cancelled): an admin sees to it.
    case "failed":
    case "gave_up":
    case "stopped":
      return "held";
  }
}

/** Whether a confirmation is done with: delivered, didn't arrive, or isn't to be tried again. */
export function isSettled(phase: ConfirmationPhase) {
  return phase === "delivered" || phase === "undelivered" || phase === "held";
}

/** The statuses a Resend webhook event reports (`bookingEmailMachine.ts`'s `EVENT_BY_STATUS` keys). */
export const webhookStatusValidator = v.union(
  v.literal("bounced"),
  v.literal("complained"),
  v.literal("delivered"),
  v.literal("delivery_delayed"),
  v.literal("failed"),
  v.literal("sent"),
  v.literal("suppressed"),
);

/**
 * A booking email as its first attempt wrote it (`bookingEmail.attempt`),
 * sealed: every retry sends exactly this, so Resend never sees the same
 * idempotency key with another body (a `409 invalid_idempotent_request`).
 * Kept a little over Resend's 24-hour window (`emailDeliveries.pruneTransient`).
 */
export const bookingEmailContentFieldsValidator = v.object({
  emailId: v.id("bookingEmails"),
  /** The `RenderedEmail` (subject, HTML, text) as JSON, sealed like a personnummer: it links the booking's page. */
  sealed: v.string(),
});

/**
 * A webhook event about a Resend id no booking email has yet
 * (`emailDeliveries.recordEvent`): Resend answered it before the attempt
 * that sent it was recorded, or for an attempt recorded as timed out. When
 * an attempt records that id (`ACCEPTED`), its events are replayed to its
 * machine, oldest first. Kept 48 hours, which also drops other senders'
 * (password resets, other deployments) that will never be ours.
 */
export const parkedWebhookEventFieldsValidator = v.object({
  problem: v.union(v.string(), v.null()),
  resendId: v.string(),
  status: webhookStatusValidator,
  statusAt: v.number(),
});
