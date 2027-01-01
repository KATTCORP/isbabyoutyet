import { env } from "./_generated/server";

/**
 * What Convex and the web app sign to each other with: cache purges, and a
 * visitor's address. The secret behind every session never leaves Convex.
 */
export function sharedSecret() {
  return env.WEB_BACKEND_SECRET;
}
