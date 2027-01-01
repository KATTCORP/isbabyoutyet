import { env } from "./_generated/server";

/**
 * What Convex and the web app sign to each other with: cache purges, and a
 * visitor's address. `BETTER_AUTH_SECRET` unless both have `WEB_BACKEND_SECRET`,
 * so that the secret behind every session can stay in Convex.
 */
export function sharedSecret() {
  return env.WEB_BACKEND_SECRET || env.BETTER_AUTH_SECRET;
}
