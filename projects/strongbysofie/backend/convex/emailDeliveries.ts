/**
 * Where each of a booking's emails stands (`emailDeliveries`): one row per
 * email the booking sent (its confirmation, each admin notification, its
 * receipt), written when the sender answers and moved along by Resend's
 * webhooks (`http.ts`, `resendWebhook.ts`). Admins read them on the booking's
 * card (`bookings.listForCourse`) and, for the ones that didn't arrive, on
 * the overview (`bookings.emailProblems`).
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import {
  BOOKING_EMAIL_KINDS,
  EMAIL_DELIVERY_STATUSES,
  EMAIL_PROBLEM_STATUSES,
  PROBLEM_MAX_LENGTH,
  supersedes,
} from "../src/emailDeliveries";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";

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

/** A row of `emailDeliveries`. */
export const emailDeliveryFieldsValidator = v.object({
  bookingId: v.id("bookings"),
  /** When an admin marked a problem with it as handled (`bookings.dismissEmailProblem`); `null` until then. */
  dismissedAt: v.union(v.number(), v.null()),
  kind: bookingEmailKindValidator,
  /** Resend's explanation of a bounce or failure, or the send's error; `null` when all is well. */
  problem: v.union(v.string(), v.null()),
  /** Resend's id of the email, which its webhooks name; `null` when logged locally or refused. */
  resendId: v.union(v.string(), v.null()),
  status: emailDeliveryStatusValidator,
  /** When it got its status (ms). */
  statusAt: v.number(),
  /** Who it was for (on a preview Resend got the test inbox instead). */
  to: v.string(),
});

/** How a booking's email stands, as admins see it. */
export const bookingEmailStatusValidator = v.object({
  kind: bookingEmailKindValidator,
  problem: v.union(v.string(), v.null()),
  status: emailDeliveryStatusValidator,
  statusAt: v.number(),
  to: v.string(),
});

export type BookingEmailStatus = Infer<typeof bookingEmailStatusValidator>;

/** Every email of a booking, in the order they were sent. */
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
      kind: row.kind,
      problem: row.problem,
      status: row.status,
      statusAt: row.statusAt,
      to: row.to,
    }));
}

/** What the email actions record once the sender answered. */
export const recordSent = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    kind: bookingEmailKindValidator,
    problem: v.union(v.string(), v.null()),
    resendId: v.union(v.string(), v.null()),
    status: v.union(v.literal("accepted"), v.literal("logged"), v.literal("rejected")),
    to: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("emailDeliveries", {
      ...args,
      dismissedAt: null,
      problem: args.problem?.slice(0, PROBLEM_MAX_LENGTH) ?? null,
      statusAt: Date.now(),
    });
    return null;
  },
  returns: v.null(),
});

/**
 * One Resend webhook event (`resendWebhook.ts`, after its signature is
 * checked). Moves the email's delivery along when the event is newer news
 * (`supersedes`), so a repeated or late event changes nothing. Answers what
 * it was about, for the log: `null` for an email that isn't a booking's
 * (another deployment's, a password reset, …).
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
