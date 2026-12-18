/**
 * Where each of a booking's emails stands (`bookingEmails`): one row per
 * email (its confirmation, each admin notification, its receipt), born when
 * the email is due and moved along by the `bookingEmail` machine
 * (`bookingEmailMachine.ts`): by each attempt to send it (`recordAttempt`),
 * by the machine's own timers while it is retried, and then by Resend's
 * webhooks (`recordEvent`). Admins read them on the booking's card
 * (`bookings.listForCourse`) and, for the ones that didn't arrive, on the
 * overview (`bookings.emailProblems`). The backend README's Emails section
 * has the whole flow.
 */
import type { InternalCtx, JobCtx } from "@convex-dev/state-machines";
import { v } from "convex/values";
import type { Infer } from "convex/values";
import { PROBLEM_MAX_LENGTH } from "../src/emailDeliveries";
import type { BookingEmailKind } from "../src/emailDeliveries";
import type { NotificationConfirmation } from "@strongbysofie/email";
import type { DataModel, Id } from "./_generated/dataModel";
import { internalMutation as rawInternalMutation, internalQuery } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { adminNotificationEmails } from "./admins";
import { EVENT_BY_STATUS, bookingEmail, webhookStatusValidator } from "./bookingEmailMachine";
import {
  attemptOutcomeValidator,
  bookingEmailKindValidator,
  confirmationPhase,
} from "./bookingEmailValidators";
import type {
  AttemptOutcome,
  BookingEmailState,
  BookingEmailStatus,
} from "./bookingEmailValidators";
import { internalMutation } from "./machines";

/** How a row's state reads as a status, as admins and the API see it. */
export function statusOf(state: BookingEmailState): Omit<BookingEmailStatus, "kind" | "to"> {
  const status: Pick<BookingEmailStatus, "attempts" | "status" | "statusAt"> = {
    attempts: state.attempts,
    status: state.kind,
    statusAt: state.at,
  };
  switch (state.kind) {
    case "retrying":
      return { ...status, problem: state.lastProblem };
    case "gave_up":
      return {
        ...status,
        problem: `Gave up after ${state.attempts} attempts: ${state.lastProblem}`.slice(
          0,
          PROBLEM_MAX_LENGTH,
        ),
      };
    default:
      return { ...status, problem: "problem" in state ? state.problem : null };
  }
}

/** Every email of a booking, in the order they were written. */
export async function bookingEmailStatuses(
  ctx: Pick<QueryCtx, "db">,
  bookingId: Id<"bookings">,
): Promise<Array<BookingEmailStatus>> {
  const rows = await ctx.db
    .query("bookingEmails")
    .withIndex("by_bookingId_and_kind", (q) => q.eq("bookingId", bookingId))
    // The newest 20 (a booking has a handful), shown oldest first.
    .order("desc")
    .take(20);
  return rows
    .toSorted((a, b) => a._creationTime - b._creationTime)
    .map((row) => ({ ...statusOf(row.state), kind: row.kind, to: row.to }));
}

/**
 * Where the confirmation is, as the admins' notification says it
 * (`NotificationConfirmation`). `null` (a booking from before confirmations
 * were rows, whose notification a deploy left scheduled) reads as sent:
 * then, the notification went only once the confirmation was accepted.
 */
export function notificationConfirmationStatus(
  state: BookingEmailState | null,
): NotificationConfirmation {
  const phase = state === null ? "sent" : confirmationPhase(state);
  if (phase === "delivered" || phase === "sent" || phase === "undelivered") {
    return phase;
  }
  // Not sent for a reason of ours: it didn't arrive, and is the admins' to see to.
  if (phase === "held") {
    return "undelivered";
  }
  return "pending";
}

/** A booking's latest confirmation: the one sent to its current address. */
export async function latestConfirmation(ctx: Pick<QueryCtx, "db">, bookingId: Id<"bookings">) {
  return await ctx.db
    .query("bookingEmails")
    .withIndex("by_bookingId_and_kind", (q) =>
      q.eq("bookingId", bookingId).eq("kind", "confirmation"),
    )
    .order("desc")
    .first();
}

/** The ctx of the machines' `internalMutation` (`machines.ts`), which may send `server` events. */
export type MachineCtx = JobCtx<DataModel> & InternalCtx;

/** One email a booking is to send. */
type NewDelivery = {
  readonly bookingId: Id<"bookings">;
  readonly kind: BookingEmailKind;
  readonly to: string;
};

/** Writes an email down as `sending`, its first attempt scheduled right away (the machine's `attempt` job). */
export async function queueDelivery(ctx: MachineCtx, delivery: NewDelivery) {
  const created = await bookingEmail.create(ctx, delivery, { type: "EMAIL_REQUESTED" });
  return created.id;
}

/**
 * A booking's confirmation (`bookings.start`) or receipt
 * (`bookings.markPaid`): written down, its first attempt scheduled. Those
 * call it as a nested mutation, in their own transaction: only the
 * machines' builders may create its row.
 */
export const queueEmail = internalMutation({
  args: { bookingId: v.id("bookings"), kind: bookingEmailKindValidator, to: v.string() },
  handler: async (ctx, args) => {
    await queueDelivery(ctx, args);
    return null;
  },
  returns: v.null(),
});

/**
 * The booking machine's `notifyAdmins` job (`bookingMachine.ts`): a
 * notification to every admin about a booking, saying where its
 * confirmation is then (`bookings.bookingEmailContext`). The machine sends
 * it once; a nested mutation, as who the admins are is Better Auth's
 * (`adminNotificationEmails`), which an effect can't ask. The demo admin
 * gets none.
 */
export const notifyAdmins = internalMutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    for (const to of await adminNotificationEmails(ctx)) {
      await queueDelivery(ctx, { bookingId: args.bookingId, kind: "notification", to });
    }
    return null;
  },
  returns: v.null(),
});

/** An email being sent, as an attempt needs it; `null` once it isn't (`sending`). */
export const pending = internalQuery({
  args: { deliveryId: v.id("bookingEmails") },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get("bookingEmails", args.deliveryId);
    if (!delivery || delivery.state.kind !== "sending") {
      return null;
    }
    // A cancelled booking's emails stop (its `BOOKING_CANCELLED`); nothing goes for one.
    const booking = await ctx.db.get("bookings", delivery.bookingId);
    if (booking?.state.kind === "cancelled") {
      return null;
    }
    // Which of the booking's emails of this kind it is (1 for the first), for its idempotency key.
    const earlier = await ctx.db
      .query("bookingEmails")
      .withIndex("by_bookingId_and_kind", (q) =>
        q
          .eq("bookingId", delivery.bookingId)
          .eq("kind", delivery.kind)
          .lt("_creationTime", delivery._creationTime),
      )
      .take(20);
    return {
      bookingId: delivery.bookingId,
      id: delivery._id,
      kind: delivery.kind,
      number: earlier.length + 1,
      to: delivery.to,
    };
  },
  returns: v.union(
    v.object({
      bookingId: v.id("bookings"),
      id: v.id("bookingEmails"),
      kind: bookingEmailKindValidator,
      number: v.number(),
      to: v.string(),
    }),
    v.null(),
  ),
});

/** An event the machine's `server` sends. */
type ServerEvent = Infer<typeof bookingEmail.events.server>;

/** The machine's event for how an attempt went. */
function attemptEvent(outcome: AttemptOutcome): ServerEvent {
  if (outcome.result === "logged") {
    return { type: "LOGGED" };
  }
  if (outcome.result === "accepted") {
    return { resendId: outcome.resendId, type: "ACCEPTED" };
  }
  const reason = outcome.reason.slice(0, PROBLEM_MAX_LENGTH);
  if (outcome.failure === "transient") {
    return { reason, retryAfterMs: outcome.retryAfterMs, type: "SEND_ATTEMPT_FAILED" };
  }
  return { failure: outcome.failure, reason, type: "SEND_ATTEMPT_REFUSED" };
}

/**
 * Records an attempt to send an email (`bookingEmail.attempt`) as the
 * machine's event: it decides what follows (accepted, retried later,
 * rejected or given up on) and logs it. An attempt for an email no longer
 * `sending` (a late or repeated one) is refused by the machine and changes
 * nothing. A confirmation that settles here (logged, refused, or given
 * up on) tells its booking (`booking.CONFIRMATION_*`).
 */
export const recordAttempt = internalMutation({
  args: { deliveryId: v.id("bookingEmails"), outcome: attemptOutcomeValidator },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get("bookingEmails", args.deliveryId);
    if (!delivery) {
      return null;
    }
    // A confirmation that settles here tells its booking (the machine's links).
    await bookingEmail.trySend(ctx, delivery._id, attemptEvent(args.outcome));
    return null;
  },
  returns: v.null(),
});

/**
 * One Resend webhook event (`resendWebhook.ts`, once the Resend component
 * has checked its signature and recorded it), sent to its email's machine;
 * a confirmation that settles with it tells its booking.
 * The machine takes it only when it is newer news; a repeated, late or
 * out-of-order event is refused and changes nothing (`changed: false`).
 * Answers what it was about, for the log: `null` for an email that isn't a
 * booking's (another deployment's, a password reset, …), and `retry_later`
 * when it may be one whose attempt isn't recorded yet (any of ours still
 * `sending`): the webhook answers `503` and Resend sends it again.
 */
export const recordEvent = internalMutation({
  args: {
    problem: v.union(v.string(), v.null()),
    resendId: v.string(),
    status: webhookStatusValidator,
    statusAt: v.number(),
  },
  handler: async (ctx, args) => {
    const email = await ctx.db
      .query("bookingEmails")
      .withIndex("by_state_resendId", (q) => q.eq("state.resendId", args.resendId))
      .unique();
    if (!email) {
      // Resend may answer its webhook before the attempt that sent it is recorded (`ACCEPTED`):
      // while any of ours is still `sending`, the event may be its, so Resend is asked to retry.
      const sending = await ctx.db
        .query("bookingEmails")
        .withIndex("by_state_kind_and_staleAt", (q) => q.eq("state.kind", "sending"))
        .first();
      return sending ? "retry_later" : null;
    }
    const booking = await ctx.db.get("bookings", email.bookingId);
    const result = await bookingEmail.trySend(ctx, email._id, {
      at: args.statusAt > 0 ? args.statusAt : Date.now(),
      problem: args.problem,
      type: EVENT_BY_STATUS[args.status],
    });
    return {
      changed: result.status === "done",
      kind: email.kind,
      reference: booking?.reference ?? null,
    };
  },
  returns: v.union(
    v.object({
      changed: v.boolean(),
      kind: bookingEmailKindValidator,
      reference: v.union(v.string(), v.null()),
    }),
    v.literal("retry_later"),
    v.null(),
  ),
});

/** How many old rows one run deletes: production has a handful. */
const LEGACY_DELETE_BATCH = 500;

/**
 * Deploy step (`configure:vercel`, every target): deletes the rows of
 * `emailDeliveries`, the table before `bookingEmails`. Production's are
 * test bookings' only, so they are dropped rather than copied. Safe to run
 * again; answers how many it deleted and whether any may be left (`more`:
 * the deploy step runs it again until there are none). A follow-up
 * removes the table and this step once production has run it.
 */
export const deleteLegacyDeliveries = rawInternalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("emailDeliveries").take(LEGACY_DELETE_BATCH);
    for (const row of rows) {
      await ctx.db.delete("emailDeliveries", row._id);
    }
    // The deploy step calls it again while `more` (`configureVercel.ts`), so the table empties.
    return { deleted: rows.length, more: rows.length === LEGACY_DELETE_BATCH };
  },
  returns: v.object({ deleted: v.number(), more: v.boolean() }),
});

/**
 * A notification or receipt a job scheduled before the machines asks for
 * (`bookingEmail.sendAdminNotifications`, `sendReceiptEmail`): queued
 * through the machine unless the booking already has that email, or isn't
 * there, or (a receipt) isn't paid. Logged either way, by reference.
 *
 * @todo Remove with the old email table (backend README, Schema changes).
 */
export const queueLegacy = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    kind: v.union(v.literal("notification"), v.literal("receipt")),
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get("bookings", args.bookingId);
    const existing = await ctx.db
      .query("bookingEmails")
      .withIndex("by_bookingId_and_kind", (q) =>
        q.eq("bookingId", args.bookingId).eq("kind", args.kind),
      )
      .first();
    const reference = booking?.reference ?? "(gone)";
    if (!booking || existing || (args.kind === "receipt" && booking.state.kind !== "paid")) {
      console.warn("booking.legacy_email_skipped", { email: args.kind, reference });
      return null;
    }
    if (args.kind === "receipt") {
      await queueDelivery(ctx, {
        bookingId: booking._id,
        kind: "receipt",
        to: booking.participant.email,
      });
    } else {
      for (const to of await adminNotificationEmails(ctx)) {
        await queueDelivery(ctx, { bookingId: booking._id, kind: "notification", to });
      }
    }
    console.log("booking.legacy_email_queued", { email: args.kind, reference });
    return null;
  },
  returns: v.null(),
});
