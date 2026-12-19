/**
 * An auth call the server refused (wrong password, email taken, rate
 * limited, an expired reset link), with a message for the person in the
 * page's language. The auth forms show it as a toast; anything else an auth
 * flow throws is unexpected and left for Sentry.
 */
export class AuthError extends Error {
  override name = "AuthError";
}
