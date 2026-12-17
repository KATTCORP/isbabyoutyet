import { SELLER_PROBLEMS } from "@strongbysofie/backend/src/seller";
import type { McpTokenProblem } from "@strongbysofie/backend/src/mcpTokens";
import type { SellerProblem } from "@strongbysofie/backend/src/seller";
import { VENUE_PROBLEMS } from "@strongbysofie/backend/src/venues";
import type { VenueAdminError, VenueProblem } from "@strongbysofie/backend/src/venues";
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

const venueRejection = z.object({
  code: z.literal("VENUE_REJECTED"),
  problems: z.array(z.enum(VENUE_PROBLEMS)),
});

/** Every reason `venues.create` / `venues.update` rejected a venue, or `null` for another error. */
export function venueProblems(error: Error): ReadonlyArray<VenueProblem> | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = venueRejection.safeParse(error.data);
  return parsed.success ? parsed.data.problems : null;
}

const venueAdminErrorData = z.union([
  z.object({ code: z.literal("VENUE_IN_USE"), courses: z.number() }),
  z.object({ code: z.literal("VENUE_IS_DEFAULT") }),
  z.object({ code: z.literal("VENUE_NOT_FOUND") }),
]);

/** Why `venues.remove` (or another venue change) said no, or `null` for another error. */
export function venueAdminError(error: Error): VenueAdminError | null {
  if (!(error instanceof ConvexError)) {
    return null;
  }
  const parsed = venueAdminErrorData.safeParse(error.data);
  return parsed.success ? parsed.data : null;
}
