/**
 * A booking's page is `/booking/<token>`, and whoever has the token sees
 * the booking. Error reports and traces carry URLs (the page's own, the
 * navigation breadcrumbs, the request), so the token is cut out of
 * everything sent to Sentry: `/booking/[token]`.
 */
const BOOKING_TOKEN_IN_PATH = /(\/booking\/)[A-Za-z0-9_-]+/g;

export function redactBookingTokens(text: string) {
  return text.replaceAll(BOOKING_TOKEN_IN_PATH, "$1[token]");
}
