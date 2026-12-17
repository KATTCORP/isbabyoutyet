/**
 * Where each of a booking's emails stands (`emailDeliveries`): one row per
 * email (its confirmation, each admin notification, its receipt), written
 * when the email is due, moved along by each attempt to send it
 * (`recordAttempt`, retried with backoff while it may still go) and then by
 * Resend's webhooks (`resendWebhook.ts`). Admins read them on the booking's
 * card (`bookings.listForCourse`) and, for the ones that didn't arrive, on
 * the overview (`bookings.emailProblems`). The backend README's Emails
 * section has the whole flow.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import {
  EMAIL_MAX_ATTEMPTS,
  PROBLEM_MAX_LENGTH,
  afterFailure,
  isPendingDelivery,
  supersedes,
} from "../src/emailDeliveries";
import type { BookingEmailKind } from "../src/emailDeliveries";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { adminNotificationEmails } from "./admins";
import {
  attemptOutcomeValidator,
  bookingEmailKindValidator,
  emailDeliveryStatusValidator,
  failureKindValidator,
} from "./emailDeliveryValidators";
import type { BookingEmailStatus } from "./emailDeliveryValidators";

/** Attempts made, for a row from before they were counted (one). */
export function attemptsOf(delivery: Pick<Doc<"emailDeliveries">, "attempts">) {
  return delivery.attempts ?? 1;
}

/** Every email of a booking, in the order they were written. */
export async function bookingEmailStatuses(
  ctx: Pick<QueryCtx, "db">,
  bookingId: Id<"bookings">,
): Promise<Array<BookingEmailStatus>> {
  const rows = await ctx.db
    .query("emailDeliveries")
    .withIndex("by_bookingId_and_kind", (q) => q.eq("bookingId", bookingId))
    .take(20);
  return rows
    .toSorted((a, b) => a._creationTime - b._creationTime)
    .map((row) => ({
      attempts: attemptsOf(row),
      kind: row.kind,
      problem: row.problem,
      status: row.status,
      statusAt: row.statusAt,
      to: row.to,
    }));
}

/** One email a booking is to send. */
type NewDelivery = {
  readonly bookingId: Id<"bookings">;
  readonly kind: BookingEmailKind;
  readonly to: string;
};

/**
 * Writes an email down as `sending`, for `bookings.start` to send itself
 * (`nextAttemptAt: null`: nothing else tries it).
 */
export async function insertDelivery(ctx: MutationCtx, delivery: NewDelivery) {
  return await ctx.db.insert("emailDeliveries", {
    ...delivery,
    attempts: 0,
    dismissedAt: null,
    emailId: null,
    nextAttemptAt: null,
    problem: null,
    resendId: null,
    status: "sending",
    statusAt: Date.now(),
  });
}

/** Writes an email down and schedules its first attempt (`bookingEmail.attempt`) right away. */
export async function queueDelivery(ctx: MutationCtx, delivery: NewDelivery) {
  const now = Date.now();
  const deliveryId = await ctx.db.insert("emailDeliveries", {
    ...delivery,
    attempts: 0,
    dismissedAt: null,
    emailId: null,
    nextAttemptAt: now,
    problem: null,
    resendId: null,
    status: "sending",
    statusAt: now,
  });
  await ctx.scheduler.runAfter(0, internal.bookingEmail.attempt, { deliveryId });
  return deliveryId;
}

/**
 * Queues a notification to every admin about a booking, once: does nothing
 * when the booking already has any. The demo admin gets none
 * (`adminNotificationEmails`).
 */
async function queueAdminNotifications(ctx: MutationCtx, bookingId: Id<"bookings">) {
  const notified = await ctx.db
    .query("emailDeliveries")
    .withIndex("by_bookingId_and_kind", (q) =>
      q.eq("bookingId", bookingId).eq("kind", "notification"),
    )
    .first();
  if (notified) {
    return;
  }
  for (const to of await adminNotificationEmails(ctx)) {
    await queueDelivery(ctx, { bookingId, kind: "notification", to });
  }
}

/** An email still being tried, as an attempt needs it; `null` once it isn't (`isPendingDelivery`). */
export const pending = internalQuery({
  args: { deliveryId: v.id("emailDeliveries") },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get("emailDeliveries", args.deliveryId);
    if (!delivery || !isPendingDelivery(delivery.status)) {
      return null;
    }
    return {
      bookingId: delivery.bookingId,
      id: delivery._id,
      kind: delivery.kind,
      to: delivery.to,
    };
  },
  returns: v.union(
    v.object({
      bookingId: v.id("bookings"),
      id: v.id("emailDeliveries"),
      kind: bookingEmailKindValidator,
      to: v.string(),
    }),
    v.null(),
  ),
});

/** The booking's own record that its confirmation or receipt went out. */
async function markEmailed(
  ctx: MutationCtx,
  opts: { booking: Doc<"bookings">; kind: BookingEmailKind },
) {
  const emails = opts.booking.emails;
  const now = Date.now();
  if (opts.kind === "confirmation") {
    await ctx.db.patch("bookings", opts.booking._id, {
      emails: { ...emails, confirmationSentAt: emails.confirmationSentAt ?? now },
    });
  } else if (opts.kind === "receipt") {
    await ctx.db.patch("bookings", opts.booking._id, {
      emails: { ...emails, receiptSentAt: emails.receiptSentAt ?? now },
    });
  }
}

/** "in 10 minutes", "in 2 hours": a slow retry's wait (`CONFIG_RETRY_DELAYS_MS`), for a Sentry message. */
function inWords(ms: number) {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? `in ${minutes} minutes` : `in ${Math.round(minutes / 60)} hours`;
}

/** What a failed attempt logs and, when it is ours to fix, reports. */
type FailureReport = {
  readonly attempts: number;
  readonly kind: BookingEmailKind;
  readonly reason: string;
  readonly reference: string;
};

/**
 * Records an attempt to send an email, from `bookings.start` (the
 * confirmation's first) or `bookingEmail.attempt` (every other), and does
 * what follows:
 *
 * - **accepted / logged:** done; a confirmation or receipt is marked sent
 *   on its booking.
 * - **failed:** tried again after the next wait while that may help
 *   (`afterFailure`: Resend busy or down, or our key or domain), up to
 *   `EMAIL_MAX_ATTEMPTS`; otherwise `rejected` or `gave_up`, which the
 *   admin's overview lists as a to-do. Our failures (`config`, `payload`,
 *   giving up) are reported to Sentry with the reason (`reportFailure`); a
 *   refused address is not.
 *
 * A confirmation's first outcome, whichever, queues the admins'
 * notifications: the booking stands. An attempt for an email no longer
 * being tried (a late or repeated one) changes nothing.
 */
export const recordAttempt = internalMutation({
  args: { deliveryId: v.id("emailDeliveries"), outcome: attemptOutcomeValidator },
  handler: async (ctx, args) => {
    const delivery = await ctx.db.get("emailDeliveries", args.deliveryId);
    if (!delivery || !isPendingDelivery(delivery.status)) {
      return null;
    }
    const booking = await ctx.db.get("bookings", delivery.bookingId);
    const attempts = (delivery.attempts ?? 0) + 1;
    const now = Date.now();
    const outcome = args.outcome;
    if (outcome.result === "failed") {
      await recordFailure(ctx, {
        delivery,
        failure: outcome.failure,
        report: {
          attempts,
          kind: delivery.kind,
          reason: outcome.reason.slice(0, PROBLEM_MAX_LENGTH),
          reference: booking?.reference ?? "(gone)",
        },
      });
    } else {
      await ctx.db.patch("emailDeliveries", delivery._id, {
        attempts,
        emailId: outcome.result === "accepted" ? outcome.emailId : null,
        nextAttemptAt: null,
        problem: null,
        resendId: outcome.result === "accepted" ? outcome.resendId : null,
        status: outcome.result,
        statusAt: now,
      });
      if (booking) {
        await markEmailed(ctx, { booking, kind: delivery.kind });
      }
    }
    if (booking && delivery.kind === "confirmation") {
      await queueAdminNotifications(ctx, booking._id);
    }
    return null;
  },
  returns: v.null(),
});

/** What a failed attempt logs: never an address. */
type FailureLog = {
  readonly attempt: number;
  readonly email: BookingEmailKind;
  readonly failure: Infer<typeof failureKindValidator>;
  readonly reason: string;
  readonly reference: string;
};

async function recordFailure(
  ctx: MutationCtx,
  opts: {
    readonly delivery: Doc<"emailDeliveries">;
    readonly failure: Infer<typeof failureKindValidator>;
    readonly report: FailureReport;
  },
) {
  const { delivery, report } = opts;
  const now = Date.now();
  const next = afterFailure({ attempts: report.attempts, kind: opts.failure });
  const what = `Booking ${report.reference}: ${report.kind}`;
  const details: FailureLog = {
    attempt: report.attempts,
    email: report.kind,
    failure: opts.failure,
    reason: report.reason,
    reference: report.reference,
  };
  if (next.status === "retrying") {
    await ctx.db.patch("emailDeliveries", delivery._id, {
      attempts: report.attempts,
      nextAttemptAt: now + next.retryInMs,
      problem: report.reason,
      status: "retrying",
      statusAt: now,
    });
    await ctx.scheduler.runAfter(next.retryInMs, internal.bookingEmail.attempt, {
      deliveryId: delivery._id,
    });
    console.warn("booking.email_retrying", { ...details, retryInMs: next.retryInMs });
    if (opts.failure === "config") {
      await reportFailure(ctx, {
        message: `${what} not sent (attempt ${report.attempts} of ${EMAIL_MAX_ATTEMPTS}, trying again ${inWords(next.retryInMs)}): ${report.reason}`,
      });
    }
    return;
  }
  const problem =
    next.status === "gave_up"
      ? `Gave up after ${report.attempts} attempts: ${report.reason}`.slice(0, PROBLEM_MAX_LENGTH)
      : report.reason;
  await ctx.db.patch("emailDeliveries", delivery._id, {
    attempts: report.attempts,
    nextAttemptAt: null,
    problem,
    status: next.status,
    statusAt: now,
  });
  if (opts.failure === "recipient") {
    // Someone's address, not an incident: Sofie sees it on /admin.
    console.warn("booking.email_undeliverable", details);
    return;
  }
  console.error("booking.email_not_sent", { ...details, status: next.status });
  await reportFailure(ctx, {
    message:
      next.status === "gave_up"
        ? `${what} never sent, gave up after ${report.attempts} attempts: ${report.reason}`
        : `${what} not sent, and not tried again: ${report.reason}`,
  });
}

/** Schedules {@link reportEmailFailure}, which fails with `message` so it reaches Sentry. */
async function reportFailure(ctx: MutationCtx, opts: { message: string }) {
  await ctx.scheduler.runAfter(0, internal.emailDeliveries.reportEmailFailure, opts);
}

/**
 * Only fails, with a booking email's failure as its message: Convex reports
 * a failed function to Sentry, so the incident arrives there saying why
 * (Resend's reason), while the booking stands. The message never holds an
 * address (`emailSender.ts` cuts them out), a token or a personnummer.
 */
export const reportEmailFailure = internalMutation({
  args: { message: v.string() },
  handler: async (_ctx, args) => {
    throw new Error(args.message);
  },
  returns: v.null(),
});

/** How late a due attempt may be before {@link resumeStalled} starts it again. */
export const STALLED_AFTER_MS = 15 * 60_000;

/**
 * A cron's safety net (`crons.ts`): starts again any email whose attempt is
 * long overdue, because the action that was to make it died before
 * recording anything (Convex doesn't retry a failed action). A confirmation
 * `bookings.start` is sending itself has no `nextAttemptAt`, so it is left
 * to `bookings.dropUnconfirmed`.
 */
export const resumeStalled = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let resumed = 0;
    for (const status of ["sending", "retrying"] as const) {
      const stalled = await ctx.db
        .query("emailDeliveries")
        .withIndex("by_status_and_nextAttemptAt", (q) =>
          q
            .eq("status", status)
            .gte("nextAttemptAt", 0)
            .lt("nextAttemptAt", now - STALLED_AFTER_MS),
        )
        .take(50);
      for (const delivery of stalled) {
        await ctx.db.patch("emailDeliveries", delivery._id, { nextAttemptAt: now });
        await ctx.scheduler.runAfter(0, internal.bookingEmail.attempt, {
          deliveryId: delivery._id,
        });
        resumed += 1;
      }
    }
    if (resumed > 0) {
      console.warn("email.resumed_stalled", { resumed });
    }
    return null;
  },
  returns: v.null(),
});

/**
 * One Resend webhook event (`resendWebhook.ts`, once the Resend component
 * has checked its signature and recorded it). Moves the email's delivery
 * along when the event is newer news (`supersedes`), so a repeated or late
 * event changes nothing. Answers what it was about, for the log: `null` for
 * an email that isn't a booking's (another deployment's, a password reset, …).
 */
export const recordEvent = internalMutation({
  args: {
    problem: v.union(v.string(), v.null()),
    resendId: v.string(),
    status: emailDeliveryStatusValidator,
    statusAt: v.number(),
  },
  handler: async (ctx, args) => {
    const delivery = await ctx.db
      .query("emailDeliveries")
      .withIndex("by_resendId", (q) => q.eq("resendId", args.resendId))
      .unique();
    if (!delivery) {
      return null;
    }
    const booking = await ctx.db.get("bookings", delivery.bookingId);
    const statusAt = args.statusAt > 0 ? args.statusAt : Date.now();
    const changed = supersedes({ status: args.status, statusAt }, delivery);
    if (changed) {
      await ctx.db.patch("emailDeliveries", delivery._id, {
        problem: args.problem ?? delivery.problem,
        status: args.status,
        statusAt,
      });
    }
    return { changed, kind: delivery.kind, reference: booking?.reference ?? null };
  },
  returns: v.union(
    v.object({
      changed: v.boolean(),
      kind: bookingEmailKindValidator,
      reference: v.union(v.string(), v.null()),
    }),
    v.null(),
  ),
});
