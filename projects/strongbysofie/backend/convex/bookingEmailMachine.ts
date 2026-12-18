/**
 * One email a booking sends, as a state machine (`@convex-dev/state-machines`):
 * the `state` of a `bookingEmails` row, from its first attempt to what
 * Resend's webhooks last reported. The rules below are the whole lifecycle,
 * retries included:
 *
 * - **Attempts.** A row is born `sending` (`EMAIL_REQUESTED`), its first attempt scheduled. Each attempt
 *   (`bookingEmail.attemptDelivery`) reports how it went as an event:
 *   `ACCEPTED`, `LOGGED`, `SEND_ATTEMPT_FAILED` (a failure that may pass) or
 *   `SEND_ATTEMPT_REFUSED` (one that won't).
 * - **Retries are timers.** `retrying` holds when the next attempt is due
 *   (`nextAt`: exponential backoff with full jitter, `retryDelayMs`), and the library's timers' loop sends
 *   `RETRY_DUE` then, back to `sending`, whose job schedules the attempt. A
 *   `sending` row whose attempt never answers (the action died) gets
 *   `ATTEMPT_STALLED` after 15 minutes, which schedules it again. Nothing else
 *   schedules or sweeps.
 * - **Webhooks.** Resend's events move an accepted email along. An event a
 *   state doesn't list is refused (`NOT_ACCEPTED`), and one that is older
 *   news is blocked by the `newer` guard (`GUARD_BLOCKED`), so a repeated,
 *   late or out-of-order event changes nothing.
 * - **To-dos.** The states that mean it never arrived carry `handledAt`,
 *   which an admin's `ADMIN_MARKED_HANDLED` sets, once.
 *
 * What an outcome logs (and so what reaches Sentry Logs) is the `report` job's; a
 * sent confirmation or receipt is marked on its booking by `markSent`. The
 * diagram in the backend README is drawn from these rules
 * (`bookingEmailMachine.test.ts` checks it is up to date).
 */
import { defineMachine } from "@convex-dev/state-machines";
import type { JobCtx } from "@convex-dev/state-machines";
import { v } from "convex/values";
import type { GenericDatabaseReader } from "convex/server";
import type { PropertyValidators } from "convex/values";
import { EMAIL_MAX_ATTEMPTS, hasTriesLeft, retryDelayMs } from "../src/emailDeliveries";
import type { BookingEmailKind, EmailDeliveryStatus } from "../src/emailDeliveries";
import { internal } from "./_generated/api";
import type { DataModel, Doc, Id } from "./_generated/dataModel";
import { hasAdminProfile } from "./adminAccess";
import { confirmationPhase, isSettled } from "./bookingEmailValidators";
import type { BookingEmailState } from "./bookingEmailValidators";
import schema from "./schema";

/** How long an attempt may go unanswered before `ATTEMPT_STALLED` schedules it again. */
export const STALLED_AFTER_MS = 15 * 60_000;

/** What every webhook event carries: when Resend saw it, and its explanation of a problem. */
const webhookEvent = {
  at: v.number(),
  problem: v.union(v.string(), v.null()),
} satisfies PropertyValidators;

/** The machine's event for each status a Resend webhook event reports. */
export const EVENT_BY_STATUS = {
  bounced: "BOUNCED",
  complained: "COMPLAINED",
  delivered: "DELIVERED",
  delivery_delayed: "DELIVERY_DELAYED",
  failed: "FAILED",
  sent: "SENT",
  suppressed: "SUPPRESSED",
} as const satisfies Partial<Record<EmailDeliveryStatus, string>>;

export type WebhookStatus = keyof typeof EVENT_BY_STATUS;

/** One transition in the rules, as `defineMachine` reads it. */
type Transition = {
  readonly description?: string;
  readonly effect?: string;
  readonly guard?: string;
  readonly job?: string | ReadonlyArray<string>;
  readonly sends?: ReadonlyArray<{
    readonly event: string;
    readonly machine: string;
    readonly onRefused: "ignore";
  }>;
  readonly to?: BookingEmailState["kind"];
};

/**
 * A confirmation that just settled (delivered, or didn't arrive) tells its
 * booking's admin notice (`adminNotice.CONFIRMATION_SETTLED`), and logs how
 * long it took (`logSettled`).
 */
const tellSettled = [
  { event: "CONFIRMATION_SETTLED", machine: "adminNotice", onRefused: "ignore" },
] as const;

/** Bad news: the email didn't arrive. From any state that is still on its way. */
const troubleFromAnywhere = {
  BOUNCED: { effect: "bounced", job: "logSettled", sends: tellSettled, to: "bounced" },
  // A complaint means it arrived (and was marked as spam): the participant has it.
  COMPLAINED: { effect: "complained", job: "logSettled", sends: tellSettled, to: "complained" },
  FAILED: { effect: "failed", job: "logSettled", sends: tellSettled, to: "failed" },
  SUPPRESSED: { effect: "suppressed", job: "logSettled", sends: tellSettled, to: "suppressed" },
} as const satisfies Record<string, Transition>;

/** Arrived, from a state still on its way. */
const deliveredNow = {
  effect: "delivered",
  job: "logSettled",
  sends: tellSettled,
  to: "delivered",
} as const satisfies Transition;

/** Bad news after bad news: only a newer event replaces it (a bounce then a complaint, say). */
const newerTrouble = {
  BOUNCED: { effect: "bounced", guard: "newer", to: "bounced" },
  COMPLAINED: { effect: "complained", guard: "newer", to: "complained" },
  FAILED: { effect: "failed", guard: "newer", to: "failed" },
  SUPPRESSED: { effect: "suppressed", guard: "newer", to: "suppressed" },
} as const satisfies Record<string, Transition>;

/** Its booking was cancelled while it was still being tried: it stops (`stopped`). */
const bookingCancelled = {
  description: "Its booking was cancelled: it isn't tried again.",
  effect: "stop",
  to: "stopped",
} as const satisfies Transition;

/**
 * An admin asks for it to be tried again (the key or the domain fixed, a
 * bug deployed): a fresh run of attempts.
 */
const adminRetried = {
  description: "An admin asked for it to be tried again: a fresh run of attempts.",
  effect: "retryFresh",
  job: "attempt",
  to: "sending",
} as const satisfies Transition;

/** Sofie dealt with it; only once. */
const markHandled = {
  description: "An admin reached the person another way, so the to-do goes away.",
  effect: "markHandled",
  guard: "notHandled",
} as const satisfies Transition;

/**
 * The participant gave another address (the booking's `PARTICIPANT_CHANGED_EMAIL`) for
 * a confirmation that didn't arrive: the problem is handled, as a new
 * confirmation goes to the new address.
 */
const replacedHandled = {
  description: "The participant gave another address; a new confirmation goes there.",
  effect: "replacedHandled",
} as const satisfies Transition;

/** How long Resend's webhook may stay quiet about an accepted email before it counts as just sent. */
export const SILENT_AFTER_MS = 2 * 60_000;

/** The `WEBHOOK_SILENT` timer of `accepted` and `sent`. */
const silentTimer = {
  after: SILENT_AFTER_MS,
  at: "quietAt",
  description: "No webhook has said more about it in 2 minutes.",
} as const satisfies {
  readonly after: number;
  readonly at: "quietAt";
  readonly description: string;
};

/** No webhook said more: sent, as far as anyone knows; logged at error level, as a webhook may be broken. */
const silent = {
  description: "Treated as sent, and logged at error level (email.webhook_silent).",
  effect: "silent",
  job: "reportSilent",
  to: "silent",
} as const satisfies Transition;

/** What an attempt's answer does, from `sending`. */
const answers = {
  ACCEPTED: {
    description: "Resend took it and answered its id.",
    effect: "accept",
    job: "markSent",
    to: "accepted",
  },
  LOGGED: {
    description: "A local backend printed it instead of sending it.",
    effect: "log",
    job: ["markSent", "logSettled"],
    sends: tellSettled,
    to: "logged",
  },
  SEND_ATTEMPT_FAILED: [
    {
      description:
        "Resend busy or down, a rate limit, a timeout: wait a random time up to an exponential ceiling (1 min doubling to 6 h), at least Resend's Retry-After, then try again.",
      effect: "retryLater",
      guard: "triesLeft",
      job: "report",
      to: "retrying",
    },
    {
      description: `That was attempt ${EMAIL_MAX_ATTEMPTS} of ${EMAIL_MAX_ATTEMPTS}.`,
      effect: "giveUp",
      job: ["report", "logSettled"],
      sends: tellSettled,
      to: "gave_up",
    },
  ],
  SEND_ATTEMPT_REFUSED: {
    description:
      "Resend won't take the address, or refused it for a reason trying again can't fix: our API key or domain (401/403, final as in the Convex Resend component), or a bug of ours.",
    effect: "reject",
    job: ["report", "logSettled"],
    sends: tellSettled,
    to: "rejected",
  },
} as const satisfies Record<string, Transition | ReadonlyArray<Transition>>;

/** What a state that means the email didn't arrive after Resend took it carries, besides its kind. */
type Trouble = {
  readonly at: number;
  readonly attempts: number;
  readonly handledAt: number | null;
  readonly problem: string | null;
  readonly resendId: string;
};

/** A state Resend has named, so a webhook event can reach it. */
type Named = Extract<BookingEmailState, { resendId: string }>;

type WebhookArgs = {
  readonly event: { readonly at: number; readonly problem: string | null };
  readonly state: Named;
};

/**
 * The trouble an event brings: its time, and its explanation, or the
 * earlier one when it gives none. Whether an admin handled it carries on.
 */
function trouble({ event, state }: WebhookArgs): Trouble {
  const earlier = "handledAt" in state ? state : null;
  return {
    at: event.at,
    attempts: state.attempts,
    handledAt: earlier?.handledAt ?? null,
    problem: event.problem ?? earlier?.problem ?? null,
    resendId: state.resendId,
  };
}

/** What a webhook event that isn't trouble leaves of a named state: its time, attempts and id. */
function news({ event, state }: WebhookArgs): Pick<Named, "at" | "attempts" | "resendId"> {
  return { at: event.at, attempts: state.attempts, resendId: state.resendId };
}

/** "in 10 minutes", "in 2 hours": a retry's wait, for a log line's message. */
function inWords(ms: number) {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `in ${minutes} minutes` : `in ${Math.round(minutes / 60)} hours`;
}

/** What a failed attempt logs: never an address. */
type FailureLog = {
  readonly attempt: number;
  readonly email: BookingEmailKind;
  readonly failure: string;
  /** The whole story in a sentence, as Sentry Logs shows it. */
  readonly message: string;
  readonly reason: string;
  readonly reference: string;
};

/** The failed attempt `report` tells of: the email, the event, and the state it led to. */
type FailedAttempt = {
  /** `SEND_ATTEMPT_FAILED` (always transient) or `SEND_ATTEMPT_REFUSED` (which says why). */
  readonly event:
    | { readonly failure: string; readonly reason: string }
    | { readonly reason: string };
  readonly next: BookingEmailState;
  readonly row: Doc<"bookingEmails">;
};

/**
 * The `report` job: one structured log line per failed attempt, by
 * reference, never an address. What is ours to fix (our API key or domain,
 * a bug, giving up) is logged at error level, which the Convex log stream sends
 * to Sentry Logs, where an alert on it is set up (backend README,
 * Alerts); a passing failure is a warning, and a refused address too
 * (someone's typo: Sofie sees it on `/admin`).
 */
async function report(ctx: JobCtx<DataModel>, failed: FailedAttempt) {
  const { event, next, row } = failed;
  const failure = "failure" in event ? event.failure : "transient";
  const booking = await ctx.db.get("bookings", row.bookingId);
  const reference = booking?.reference ?? "(gone)";
  const what = `Booking ${reference}: ${row.kind}`;
  const details: Omit<FailureLog, "message"> = {
    attempt: next.attempts,
    email: row.kind,
    failure,
    reason: event.reason,
    reference,
  };
  if (next.kind === "retrying") {
    const retryInMs = next.nextAt - next.at;
    const retrying: FailureLog & { readonly retryInMs: number } = {
      ...details,
      message: `${what} not sent (attempt ${next.attempts} of ${EMAIL_MAX_ATTEMPTS}, trying again ${inWords(retryInMs)}): ${event.reason}`,
      retryInMs,
    };
    console.warn("booking.email_retrying", retrying);
    return;
  }
  if (failure === "recipient") {
    const undeliverable: FailureLog = {
      ...details,
      message: `${what} not sent: Resend won't take the address: ${event.reason}`,
    };
    console.warn("booking.email_undeliverable", undeliverable);
    return;
  }
  const notSent: FailureLog & { readonly status: string } = {
    ...details,
    message:
      next.kind === "gave_up"
        ? `${what} never sent, gave up after ${next.attempts} attempts: ${event.reason}`
        : `${what} not sent, and not tried again: ${event.reason}`,
    status: next.kind,
  };
  console.error("booking.email_not_sent", notSent);
}

/** The `markSent` job: the booking's own record that its confirmation or receipt went out. */
async function markSent(ctx: JobCtx<DataModel>, row: Doc<"bookingEmails">) {
  const booking = await ctx.db.get("bookings", row.bookingId);
  if (!booking) {
    return;
  }
  const emails = booking.emails;
  const now = Date.now();
  switch (row.kind) {
    case "confirmation": {
      await ctx.db.patch("bookings", booking._id, {
        emails: { ...emails, confirmationSentAt: emails.confirmationSentAt ?? now },
      });
      return;
    }
    case "receipt": {
      await ctx.db.patch("bookings", booking._id, {
        emails: { ...emails, receiptSentAt: emails.receiptSentAt ?? now },
      });
      return;
    }
    // The booking keeps when its confirmation and its receipt went; nothing else.
    case "class_cancelled":
    case "notification": {
      return;
    }
    default: {
      const _exhaustive: never = row.kind;
      return _exhaustive;
    }
  }
}

/**
 * The booking a confirmation tells it has settled (delivered, or didn't
 * arrive): none (`[]`) for a notification or a receipt, for a confirmation
 * a newer one replaced, or for one that had settled already (a bounce
 * after a bounce).
 */
async function settledBooking(args: {
  readonly db: GenericDatabaseReader<DataModel>;
  readonly row: Doc<"bookingEmails">;
  readonly state: BookingEmailState;
}): Promise<Array<Id<"bookings">>> {
  const { db, row, state } = args;
  if (row.kind !== "confirmation" || isSettled(confirmationPhase(state))) {
    return [];
  }
  const latest = await db
    .query("bookingEmails")
    .withIndex("by_bookingId_and_kind", (q) =>
      q.eq("bookingId", row.bookingId).eq("kind", "confirmation"),
    )
    .order("desc")
    .first();
  return latest?._id === row._id ? [row.bookingId] : [];
}

export const bookingEmail = defineMachine(
  schema,
  {
    callers: { admin: "Only an admin can do that." },
    description:
      "One email a booking sends (its confirmation, an admin's notification, its receipt, news of a cancelled class): its attempts and retries until Resend takes it, then what Resend's webhooks report.",
    events: {
      admin: { ADMIN_MARKED_HANDLED: {}, ADMIN_RETRIED: {} },
      booking: {
        BOOKING_CANCELLED: {},
        CONFIRMATION_REQUESTED: {},
        RECEIPT_REQUESTED: {},
        REPLACED: {},
      },
      server: {
        ACCEPTED: { resendId: v.string() },
        BOUNCED: webhookEvent,
        COMPLAINED: webhookEvent,
        DELIVERED: webhookEvent,
        DELIVERY_DELAYED: webhookEvent,
        /**
         * `afterMs`: how long its first attempt waits; `0` but for a cancelled class's
         * emails, which go one after the other (`classCancellations.emailParticipants`).
         */
        EMAIL_REQUESTED: { afterMs: v.number() },
        FAILED: webhookEvent,
        LOGGED: {},
        SEND_ATTEMPT_FAILED: {
          reason: v.string(),
          retryAfterMs: v.union(v.number(), v.null()),
        },
        SEND_ATTEMPT_REFUSED: {
          failure: v.union(v.literal("config"), v.literal("payload"), v.literal("recipient")),
          reason: v.string(),
        },
        SENT: webhookEvent,
        SUPPRESSED: webhookEvent,
      },
    },
    guards: {
      newer: "Resend already reported something as new or newer.",
      notHandled: "It is already marked handled.",
      retryable: "Resend refused the address: another address is the participant's to give.",
      triesLeft: "That was its last attempt.",
    },
    name: "bookingEmail",
    states: {
      accepted: {
        description: "Resend took it and answered its id; waiting for a webhook to say more.",
        on: {
          ...troubleFromAnywhere,
          DELIVERED: deliveredNow,
          DELIVERY_DELAYED: { effect: "delayed", to: "delivery_delayed" },
          // Not `newer`: Resend's clock and ours differ, and `sent` comes after `accepted` anyway.
          SENT: { effect: "sent", to: "sent" },
          WEBHOOK_SILENT: silent,
        },
        timers: { WEBHOOK_SILENT: silentTimer },
      },
      bounced: {
        description: "The recipient's server refused it. Sofie should reach them another way.",
        on: {
          ...newerTrouble,
          ADMIN_MARKED_HANDLED: markHandled,
          BOUNCED: { effect: "bounced", guard: "newer" },
          REPLACED: replacedHandled,
        },
      },
      complained: {
        description: "The recipient marked it as spam.",
        on: {
          ...newerTrouble,
          ADMIN_MARKED_HANDLED: markHandled,
          COMPLAINED: { effect: "complained", guard: "newer" },
          REPLACED: replacedHandled,
        },
      },
      delivered: {
        description: "In the recipient's mail server. Ignores a late sent or delivery_delayed.",
        on: {
          ...troubleFromAnywhere,
          DELIVERED: { effect: "delivered", guard: "newer" },
        },
      },
      delivery_delayed: {
        description: "Resend is retrying. Ignores a late sent.",
        on: {
          ...troubleFromAnywhere,
          DELIVERED: deliveredNow,
          DELIVERY_DELAYED: { effect: "delayed", guard: "newer" },
        },
      },
      failed: {
        description: "Resend couldn't send it.",
        on: {
          ...newerTrouble,
          ADMIN_MARKED_HANDLED: markHandled,
          FAILED: { effect: "failed", guard: "newer" },
          REPLACED: replacedHandled,
        },
      },
      gave_up: {
        description: `Every one of its ${EMAIL_MAX_ATTEMPTS} attempts failed: it was never sent. A to-do on /admin, and an error-level log line.`,
        on: {
          ADMIN_MARKED_HANDLED: markHandled,
          ADMIN_RETRIED: adminRetried,
          REPLACED: replacedHandled,
        },
      },
      logged: {
        description: "A local backend printed it; nothing was sent, and no webhook will name it.",
      },
      rejected: {
        description:
          "Resend refused it for good: an address (a to-do), or a bug of ours (a to-do and an error-level log line). No webhook names it.",
        on: {
          ADMIN_MARKED_HANDLED: markHandled,
          ADMIN_RETRIED: { ...adminRetried, guard: "retryable" },
          REPLACED: replacedHandled,
        },
      },
      replaced: {
        description:
          "The participant gave another address before it arrived; a new confirmation went there instead.",
      },
      retrying: {
        description:
          'An attempt failed for a reason that may pass; "försöker igen (3/12)" until the next.',
        on: {
          BOOKING_CANCELLED: bookingCancelled,
          REPLACED: {
            description:
              "The participant gave another address while it was being retried: it stops, and a new confirmation goes there.",
            effect: "replace",
            to: "replaced",
          },
          RETRY_DUE: {
            description: "Its wait is over: try again.",
            effect: "tryAgain",
            job: "attempt",
            to: "sending",
          },
        },
        timers: { RETRY_DUE: { at: "nextAt", description: "When the next attempt is due." } },
      },
      sending: {
        description: "An attempt is being made; nothing heard from it yet.",
        on: {
          ...answers,
          ATTEMPT_STALLED: {
            description:
              "The attempt never answered (its action died): schedule it again. Resend's idempotency key keeps it from going twice.",
            job: "attempt",
          },
          BOOKING_CANCELLED: bookingCancelled,
        },
        timers: {
          ATTEMPT_STALLED: {
            after: STALLED_AFTER_MS,
            at: "staleAt",
            description: "An attempt that hasn't answered in 15 minutes never will.",
          },
        },
      },
      sent: {
        description: "Resend sent it on.",
        on: {
          WEBHOOK_SILENT: silent,
          ...troubleFromAnywhere,
          DELIVERED: deliveredNow,
          DELIVERY_DELAYED: { effect: "delayed", to: "delivery_delayed" },
          SENT: { effect: "sent", guard: "newer" },
        },
        timers: { WEBHOOK_SILENT: silentTimer },
      },
      silent: {
        description:
          "Resend took it, and no webhook said more in 2 minutes (none on previews, a broken one in production): sent, as far as anyone knows. A later event still moves it along.",
        on: {
          ...troubleFromAnywhere,
          DELIVERED: deliveredNow,
          DELIVERY_DELAYED: { effect: "delayed", to: "delivery_delayed" },
        },
      },
      start: {
        on: {
          CONFIRMATION_REQUESTED: {
            description:
              "Its booking's PARTICIPANT_CHANGED_EMAIL: a confirmation to the new address.",
            effect: "begin",
            job: "attempt",
            to: "sending",
          },
          EMAIL_REQUESTED: {
            description:
              "A booking's first confirmation (bookings.start), an admin's notification (the booking's notifyAdmins job) or the news of a cancelled class (classCancellations.emailParticipants) is due: written down, and its first attempt scheduled, after afterMs.",
            effect: "begin",
            job: "attempt",
            to: "sending",
          },
          RECEIPT_REQUESTED: {
            description: "Its booking's ADMIN_MARKED_PAID: the receipt.",
            effect: "begin",
            job: "attempt",
            to: "sending",
          },
        },
      },
      stopped: {
        description: "Its booking was cancelled while it was being tried: nothing more is sent.",
      },
      suppressed: {
        description: "Resend didn't send it: the address is on its suppression list.",
        on: {
          ...newerTrouble,
          ADMIN_MARKED_HANDLED: markHandled,
          REPLACED: replacedHandled,
          SUPPRESSED: { effect: "suppressed", guard: "newer" },
        },
      },
    },
    table: "bookingEmails",
  },
  {
    callers: { admin: async (ctx) => await hasAdminProfile(ctx) },
    effects: {
      accept: async (_ctx, { event, state }) => ({
        at: Date.now(),
        attempts: state.attempts + 1,
        kind: "accepted",
        resendId: event.resendId,
      }),
      begin: async () => ({ at: Date.now(), attempts: 0, kind: "sending" }),
      bounced: async (_ctx, args) => ({ ...trouble(args), kind: "bounced" }),
      complained: async (_ctx, args) => ({ ...trouble(args), kind: "complained" }),
      delayed: async (_ctx, args) => ({ ...news(args), kind: "delivery_delayed" }),
      delivered: async (_ctx, args) => ({ ...news(args), kind: "delivered" }),
      failed: async (_ctx, args) => ({ ...trouble(args), kind: "failed" }),
      giveUp: async (_ctx, { event, state }) => ({
        at: Date.now(),
        attempts: state.attempts + 1,
        handledAt: null,
        kind: "gave_up",
        lastProblem: event.reason,
      }),
      log: async (_ctx, { state }) => ({
        at: Date.now(),
        attempts: state.attempts + 1,
        kind: "logged",
      }),
      markHandled: async (_ctx, { state }) => ({ ...state, handledAt: Date.now() }),
      reject: async (_ctx, { event, state }) => ({
        at: Date.now(),
        attempts: state.attempts + 1,
        failure: event.failure,
        handledAt: null,
        kind: "rejected",
        problem: event.reason,
      }),
      replace: async (_ctx, { state }) => ({
        at: Date.now(),
        attempts: state.attempts,
        kind: "replaced",
      }),
      replacedHandled: async (_ctx, { state }) => ({
        ...state,
        handledAt: state.handledAt ?? Date.now(),
      }),
      retryFresh: async () => ({ at: Date.now(), attempts: 0, kind: "sending" }),
      retryLater: async (_ctx, { event, state }) => {
        const now = Date.now();
        const attempts = state.attempts + 1;
        return {
          at: now,
          attempts,
          kind: "retrying",
          lastProblem: event.reason,
          nextAt:
            now +
            retryDelayMs({
              attempts,
              random: Math.random(),
              retryAfterMs: event.retryAfterMs,
            }),
        };
      },
      sent: async (_ctx, args) => ({ ...news(args), kind: "sent" }),
      silent: async (_ctx, { state }) => ({
        at: Date.now(),
        attempts: state.attempts,
        kind: "silent",
        resendId: state.resendId,
      }),
      stop: async (_ctx, { state }) => ({
        at: Date.now(),
        attempts: state.attempts,
        kind: "stopped",
      }),
      suppressed: async (_ctx, args) => ({ ...trouble(args), kind: "suppressed" }),
      tryAgain: async (_ctx, { state }) => ({
        at: Date.now(),
        attempts: state.attempts,
        kind: "sending",
      }),
    },
    guards: {
      newer: (_ctx, { event, state }) => "at" in event && event.at > state.at,
      notHandled: (_ctx, { state }) => "handledAt" in state && state.handledAt === null,
      retryable: (_ctx, { state }) => !("failure" in state && state.failure === "recipient"),
      triesLeft: (_ctx, { state }) => hasTriesLeft(state.attempts + 1),
    },
    jobs: {
      // One attempt at the email (`bookingEmail.attempt`): right away, or for a new email at
      // its `afterMs` (a cancelled class's go one after the other: Resend takes a few a second).
      attempt: async (ctx, { event, id }) => {
        const afterMs = event.type === "EMAIL_REQUESTED" ? event.afterMs : 0;
        await ctx.scheduler.runAfter(afterMs, internal.bookingEmail.attempt, { deliveryId: id });
      },
      logSettled: async (ctx, { row, state }) => {
        // Only the booking's latest confirmation, as it settles (the same rule as its link).
        if ((await settledBooking({ db: ctx.db, row, state })).length === 0) {
          return;
        }
        const booking = await ctx.db.get("bookings", row.bookingId);
        const settled = await ctx.db.get("bookingEmails", row._id);
        if (!booking || !settled) {
          return;
        }
        console.log("booking.confirmation_settled", {
          attempts: settled.state.attempts,
          latencyMs: Math.max(0, settled.state.at - booking.createdAt),
          outcome: settled.state.kind,
          reference: booking.reference,
        });
      },
      markSent: async (ctx, { row }) => await markSent(ctx, row),
      report: async (ctx, { event, next, row }) => await report(ctx, { event, next, row }),
      reportSilent: async (ctx, { row }) => {
        const booking = await ctx.db.get("bookings", row.bookingId);
        // An error, so Sentry Logs shows it: in production it means the webhook may be broken.
        console.error("email.webhook_silent", {
          email: row.kind,
          reference: booking?.reference ?? "(gone)",
          silentForMs: SILENT_AFTER_MS,
        });
      },
    },
    links: {
      // Only the booking's latest confirmation, and only as it settles, speaks for it.
      "adminNotice.CONFIRMATION_SETTLED": async (args) => await settledBooking(args),
    },
  },
);
