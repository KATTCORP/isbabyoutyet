import type { ConvexEnvInput } from "./env";
import { convexEnvSchema } from "./env";

/**
 * Placeholder values for a local anonymous Convex backend. Local backends log
 * email instead of sending it, so the Resend key is never used. The invite
 * code is a harmless dev value, never the production one. VERCEL_ENV stays
 * unset.
 */
export const LOCAL_DEV_CONVEX_ENV = {
  BETTER_AUTH_SECRET: "localhost",
  COACH_INVITE_CODE: "dev-invite",
  EMAIL_FROM: "noreply@example.com",
  RESEND_API_KEY: "placeholder",
  SITE_URL: "http://localhost:3003",
} as const satisfies Omit<ConvexEnvInput, "VERCEL_ENV">;

type LocalDevEnvKey = keyof typeof LOCAL_DEV_CONVEX_ENV;

const LOCAL_DEV_ENV_KEYS = Object.keys(LOCAL_DEV_CONVEX_ENV).filter(
  (key): key is LocalDevEnvKey => key in LOCAL_DEV_CONVEX_ENV,
);

function localFieldNeedsSet(key: LocalDevEnvKey, existing: string | undefined) {
  return !convexEnvSchema.safeParse({ ...LOCAL_DEV_CONVEX_ENV, [key]: existing }).success;
}

/** The local placeholders that are missing or invalid in `existing`; valid values are kept. */
export function localConvexEnvUpdates(existing: Readonly<Record<string, string | undefined>>) {
  return Object.fromEntries(
    LOCAL_DEV_ENV_KEYS.filter((key) => localFieldNeedsSet(key, existing[key])).map((key) => [
      key,
      LOCAL_DEV_CONVEX_ENV[key],
    ]),
  );
}
