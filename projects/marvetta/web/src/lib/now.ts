import { MINUTE_MS } from "@marvetta/backend/src/zonedTime";

/**
 * The current minute. Time-based queries take `now` from the client
 * (queries never read the clock), rounded so every read in the same minute
 * shares one cache entry.
 */
export function minuteNow(): number {
  return Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;
}
