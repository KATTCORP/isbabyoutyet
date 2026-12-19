import { SELLER_PROBLEMS } from "@strongbysofie/backend/src/seller";
import type { McpTokenProblem } from "@strongbysofie/backend/src/mcpTokens";
import type { ReceiptSeriesRejection } from "@strongbysofie/backend/src/receipts";
import type { SellerProblem } from "@strongbysofie/backend/src/seller";
import { ConvexError } from "convex/values";
import { z } from "zod";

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

const receiptSeriesRejectionSchema = z.discriminatedUnion("code", [
  z.object({ code: z.literal("RECEIPT_NUMBER_INVALID") }),
  z.object({ code: z.literal("RECEIPT_NUMBER_TAKEN"), issuedUpTo: z.number() }),
]);

/** Why `settings.setNextReceiptNumber` refused the number, or `null` for another error. */
export function receiptSeriesRejection(error: Error): ReceiptSeriesRejection | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = receiptSeriesRejectionSchema.safeParse(error.data);
  return parsed.success ? parsed.data : null;
}
