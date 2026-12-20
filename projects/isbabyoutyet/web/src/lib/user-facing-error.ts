/**
 * An error whose message is written for the person using the app (a refused
 * sign-in, a denied notification permission, an expired session). A form's
 * submit shows the message as is (see `AppFormProvider`); any other error
 * gets the generic "Failed to submit form" and goes to Sentry.
 */
export class UserFacingError extends Error {
  override name = "UserFacingError";
}
