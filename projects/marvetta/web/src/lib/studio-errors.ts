import { STUDIO_ERROR_CODES } from "@marvetta/backend/src/errors";
import type { StudioErrorCode } from "@marvetta/backend/src/errors";
import { z } from "zod";

import { m } from "@/paraglide/messages";

/** A `ConvexError` thrown by a studio function: `{ data: { code, message } }`. */
const studioErrorSchema = z.object({
  data: z.object({ code: z.enum(STUDIO_ERROR_CODES) }),
});

/** The backend's error code, or null for anything else (network, bugs). */
export function studioErrorCode(cause: unknown): StudioErrorCode | null {
  const parsed = studioErrorSchema.safeParse(cause);
  return parsed.success ? parsed.data.data.code : null;
}

const messages = {
  ALREADY_BOOKED: m.error_already_booked,
  ALREADY_ON_WAITLIST: m.error_already_on_waitlist,
  BOOKING_PAUSED: m.error_booking_paused,
  CANCELLATION_WINDOW_PASSED: m.error_cancellation_window_passed,
  COURSE_STARTED: m.error_course_started,
  DEMO_LIMIT_REACHED: m.error_demo_limit,
  FORBIDDEN: m.error_forbidden,
  HANDLE_INVALID: m.error_handle_invalid,
  HANDLE_TAKEN: m.error_handle_taken,
  INVALID_INPUT: m.error_invalid_input,
  NOT_AUTHENTICATED: m.error_not_authenticated,
  NOT_BOOKABLE: m.error_not_bookable,
  NOT_FOUND: m.error_not_found,
  REFUND_TOO_LARGE: m.error_refund_too_large,
  SESSION_FULL: m.error_session_full,
  SESSION_HAS_BOOKINGS: m.error_session_has_bookings,
  SPOTS_LEFT: m.error_spots_left,
} satisfies Record<StudioErrorCode, () => string>;

/**
 * What to tell the coach when a studio call fails, in their language.
 *
 * @internal exported for tests
 */
export function studioErrorMessage(cause: unknown): string {
  const code = studioErrorCode(cause);
  return code ? messages[code]() : m.form_submit_failed();
}

/**
 * Runs a studio mutation and rethrows a failure as an `Error` the coach can
 * read, which is what `Form` and the toasts show.
 */
export async function withStudioErrors<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new Error(studioErrorMessage(error), { cause: error });
  }
}
