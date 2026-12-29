/**
 * What this app and Convex sign to each other with: cache purges, and a
 * visitor's address. The secret behind every session never leaves Convex.
 */
export function sharedSecret() {
  return process.env.WEB_BACKEND_SECRET;
}
