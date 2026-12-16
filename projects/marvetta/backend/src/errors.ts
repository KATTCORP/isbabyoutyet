/**
 * Codes the backend puts in `ConvexError` data (`{ code }`), so the web app
 * can show a translated message instead of a server string.
 */
export const STUDIO_ERROR_CODES = [
  "ALREADY_BOOKED",
  "ALREADY_ON_WAITLIST",
  "BOOKING_PAUSED",
  "CANCELLATION_WINDOW_PASSED",
  "COURSE_STARTED",
  "DEMO_LIMIT_REACHED",
  "FORBIDDEN",
  "HANDLE_INVALID",
  "HANDLE_TAKEN",
  "INVALID_INPUT",
  "NOT_AUTHENTICATED",
  "NOT_BOOKABLE",
  "NOT_FOUND",
  "REFUND_TOO_LARGE",
  "SESSION_FULL",
  "SESSION_HAS_BOOKINGS",
  "SPOTS_LEFT",
] as const;

export type StudioErrorCode = (typeof STUDIO_ERROR_CODES)[number];

export type StudioErrorData = {
  code: StudioErrorCode;
  /** English detail for logs and developers; the UI translates `code`. */
  message: string;
};
