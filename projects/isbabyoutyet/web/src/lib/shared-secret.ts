/**
 * What this app and Convex sign to each other with: cache purges, and a
 * visitor's address. `BETTER_AUTH_SECRET` unless both have `CDN_PURGE_SECRET`,
 * so that the secret behind every session can stay in Convex.
 */
export function sharedSecret() {
  return process.env.CDN_PURGE_SECRET || process.env.BETTER_AUTH_SECRET;
}
