/**
 * A personal request carries a cookie that changes what the server renders:
 * a session (signed-in UI and data) or a chosen language. Its response is for
 * that one visitor, so `cache.ts` never shares it, and `workers-cache.ts` never
 * takes it from the cache.
 */

/**
 * Matches a `Cookie` header with a Better Auth cookie: the session, its
 * cached data, the Convex JWT; `__Secure-` prefixed in production. It errs
 * towards a session: a false match only costs a cache hit and a token check.
 */
const SESSION_COOKIE = /better-auth\./;

/** A session cookie, or Paraglide's language cookie. */
const PERSONAL_COOKIE = /better-auth\.|PARAGLIDE_LOCALE=/;

/**
 * Whether a `Cookie` header could carry a session. Without one the visitor
 * is anonymous, and nobody needs to ask the auth server.
 */
export function hasSessionCookie(cookie: string | null | undefined) {
  return SESSION_COOKIE.test(cookie ?? "");
}

export function isPersonal(request: Request) {
  return PERSONAL_COOKIE.test(request.headers.get("Cookie") ?? "");
}
