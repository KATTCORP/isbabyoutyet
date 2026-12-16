/**
 * Matches a `Cookie` header with a Better Auth cookie: the session, its
 * cached data, the Convex JWT; `__Secure-` prefixed in production. It errs
 * towards a session: a false match only costs a token check.
 */
const SESSION_COOKIE = /better-auth\./;

/**
 * Whether a `Cookie` header could carry a session. Without one the visitor
 * is anonymous, and nobody needs to ask the auth server.
 */
export function hasSessionCookie(cookie: string | null | undefined) {
  return SESSION_COOKIE.test(cookie ?? "");
}
