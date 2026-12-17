/**
 * The validators of `emailDeliveries` and its functions, apart from them so
 * `schema.ts` can import them without the functions' imports.
 */
import { v } from "convex/values";
import type { Infer } from "convex/values";
import {
  BOOKING_EMAIL_KINDS,
  EMAIL_DELIVERY_STATUSES,
  EMAIL_PROBLEM_STATUSES,
} from "../src/emailDeliveries";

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

/** A row of `emailDeliveries`. */
export const emailDeliveryFieldsValidator = v.object({
  /**
   * How many times it has been tried.
   *
   * @todo Rows written before emails were retried lack it; reads treat that
   * as one attempt. Backfill it, then make it required (backend README,
   * Schema changes).
   */
  attempts: v.optional(v.number()),
  bookingId: v.id("bookings"),
  /** When an admin marked a problem with it as handled (`bookings.dismissEmailProblem`); `null` until then. */
  dismissedAt: v.union(v.number(), v.null()),
  /**
   * The Resend component's id of the attempt Resend accepted
   * (`resendComponent.ts`); `null` until then, and when logged locally.
   *
   * @todo Optional for rows written before the component; backfill `null`,
   * then make it required.
   */
  emailId: v.optional(v.union(v.string(), v.null())),
  kind: bookingEmailKindValidator,
  /**
   * When the next attempt is due, while it is `sending` or `retrying`;
   * `null` otherwise, and for a confirmation `bookings.start` is sending
   * itself.
   *
   * @todo Optional for rows written before emails were retried; backfill
   * `null`, then make it required.
   */
  nextAttemptAt: v.optional(v.union(v.number(), v.null())),
  /** Resend's explanation of a bounce or failure, or why the last attempt failed; `null` when all is well. */
  problem: v.union(v.string(), v.null()),
  /** Resend's id of the email, which its webhooks name; `null` until Resend accepted it. */
  resendId: v.union(v.string(), v.null()),
  status: emailDeliveryStatusValidator,
  /** When it got its status (ms). */
  statusAt: v.number(),
  /** Who it was for (on a preview Resend got the test inbox instead). */
  to: v.string(),
});

/** How a booking's email stands, as admins see it. */
export const bookingEmailStatusValidator = v.object({
  /** Attempts made so far: "försöker igen (3/8)". */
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
  v.object({
    emailId: v.union(v.string(), v.null()),
    resendId: v.union(v.string(), v.null()),
    result: v.literal("accepted"),
  }),
  v.object({ failure: failureKindValidator, reason: v.string(), result: v.literal("failed") }),
);

export type AttemptOutcome = Infer<typeof attemptOutcomeValidator>;
