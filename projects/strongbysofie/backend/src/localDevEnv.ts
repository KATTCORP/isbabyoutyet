import type { ConvexEnvInput } from "./env";
import { convexEnvSchema } from "./env";
import { DEV_PERSONAL_DATA_KEY } from "./personalDataCrypto";

/**
 * Placeholder values for a local anonymous Convex backend. It sends email
 * through the fake sender, so it has no Resend key at all, and pays with a
 * fake Swish, so it has no certificate. The personal
 * data key is the public development one; a valid key already set is kept,
 * so local data stays readable. VERCEL_ENV stays unset.
 */
export const LOCAL_DEV_CONVEX_ENV = {
  BETTER_AUTH_SECRET: "localhost",
  EMAIL_FROM: "noreply@example.com",
  EMAIL_SENDER: "fake",
  PERSONAL_DATA_KEY: DEV_PERSONAL_DATA_KEY,
  SITE_URL: "http://localhost:3004",
  // A fake Swish that pays after three seconds, with no certificate (`swish/client.ts`).
  SWISH_API_URL: "fake",
} as const satisfies Omit<ConvexEnvInput, "VERCEL_ENV">;

type LocalDevEnvKey = keyof typeof LOCAL_DEV_CONVEX_ENV;

const LOCAL_DEV_ENV_KEYS = Object.keys(LOCAL_DEV_CONVEX_ENV).filter(
  (key): key is LocalDevEnvKey => key in LOCAL_DEV_CONVEX_ENV,
);

function localFieldNeedsSet(key: LocalDevEnvKey, existing: string | undefined) {
  // Missing counts too: an optional one (`EMAIL_SENDER`) must still be set locally.
  return (
    existing === undefined ||
    !convexEnvSchema.safeParse({ ...LOCAL_DEV_CONVEX_ENV, [key]: existing }).success
  );
}

/**
 * Values earlier local setups wrote that no longer belong: the Resend
 * placeholder key from before the fake sender. Removed only while they
 * still hold exactly that value, so a key someone set by hand stays.
 */
const STALE_LOCAL_ENV = { RESEND_API_KEY: "placeholder" } as const satisfies Record<string, string>;

/** The names in `existing` that still hold a stale local value ({@link STALE_LOCAL_ENV}). */
export function staleLocalEnvNames(existing: Readonly<Record<string, string | undefined>>) {
  return Object.entries(STALE_LOCAL_ENV)
    .filter(([name, value]) => existing[name] === value)
    .map(([name]) => name);
}

/** The local values that are missing or invalid in `existing`; valid values are kept. */
export function localConvexEnvUpdates(existing: Readonly<Record<string, string | undefined>>) {
  return Object.fromEntries(
    LOCAL_DEV_ENV_KEYS.filter((key) => localFieldNeedsSet(key, existing[key])).map((key) => [
      key,
      LOCAL_DEV_CONVEX_ENV[key],
    ]),
  );
}
