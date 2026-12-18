import { SELLER_PROBLEMS } from "@strongbysofie/backend/src/seller";
import type { McpTokenProblem } from "@strongbysofie/backend/src/mcpTokens";
import type { SellerProblem } from "@strongbysofie/backend/src/seller";
import type { ClassCancellationError } from "@strongbysofie/backend/convex/classCancellations";
import { CANCEL_REASON_MAX_LENGTH } from "@strongbysofie/backend/src/courses";
import { ConvexError } from "convex/values";
import { z } from "zod";

import { m } from "@/paraglide/messages";

/**
 * Reading what the admin mutations throw as `ConvexError` data, so each
 * page can show the reason where it belongs. Anything else is `null`, and
 * the page says the action failed.
 */

const BOOKING_ADMIN_ERRORS = [
  "BOOKING_CANCELLED",
  "BOOKING_NOT_FOUND",
  "BOOKING_PAID",
  "PAID_ON_INVALID",
  "SELLER_MISSING",
] as const;

/** Why `bookings.markPaid` or `bookings.cancel` said no (`BookingAdminError`). */
export type BookingAdminErrorCode = (typeof BOOKING_ADMIN_ERRORS)[number];

const bookingAdminError = z.object({ code: z.enum(BOOKING_ADMIN_ERRORS) });

export function bookingAdminErrorCode(error: Error): BookingAdminErrorCode | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = bookingAdminError.safeParse(error.data);
  return parsed.success ? parsed.data.code : null;
}

const sellerRejection = z.object({
  code: z.literal("SELLER_REJECTED"),
  problems: z.array(z.enum(SELLER_PROBLEMS)),
});

/** Every reason `settings.saveSeller` rejected the details, or `null` for another error. */
export function sellerProblems(error: Error): ReadonlyArray<SellerProblem> | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = sellerRejection.safeParse(error.data);
  return parsed.success ? parsed.data.problems : null;
}

const mcpTokenRejection = z.object({
  code: z.literal("TOKEN_REJECTED"),
  problem: z.enum(["NAME_INVALID", "TOO_MANY_TOKENS"]),
});

/** Why `mcpTokens.create` refused to make a key, or `null` for another error. */
export function mcpTokenProblem(error: Error): McpTokenProblem | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = mcpTokenRejection.safeParse(error.data);
  return parsed.success ? parsed.data.problem : null;
}

const CLASS_CANCELLATION_ERRORS = [
  "CLASS_NOT_FOUND",
  "CLASS_STARTED",
  "COURSE_NOT_PUBLIC",
  "MESSAGE_TOO_LONG",
  "REASON_INVALID",
] as const satisfies ReadonlyArray<ClassCancellationError["code"]>;

/** Why `classCancellations.cancel` said no (`ClassCancellationError`). */
type ClassCancellationErrorCode = (typeof CLASS_CANCELLATION_ERRORS)[number];

const classCancellationError = z.object({ code: z.enum(CLASS_CANCELLATION_ERRORS) });

const classCancellationMessages = {
  CLASS_NOT_FOUND: m.admin_class_error_not_found,
  CLASS_STARTED: m.admin_class_error_started,
  COURSE_NOT_PUBLIC: m.admin_class_error_draft,
  MESSAGE_TOO_LONG: m.admin_class_error_message,
  REASON_INVALID: () => m.admin_class_error_reason({ max: CANCEL_REASON_MAX_LENGTH }),
} as const satisfies Record<ClassCancellationErrorCode, () => string>;

/** What the cancel sheet says when `classCancellations.cancel` said no, for whatever it threw. */
export function classCancellationErrorMessage(error: Error) {
  const parsed = classCancellationError.safeParse(error instanceof ConvexError ? error.data : null);
  return parsed.success
    ? classCancellationMessages[parsed.data.code]()
    : m.admin_class_error_unknown();
}
