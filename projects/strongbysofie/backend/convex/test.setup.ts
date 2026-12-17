/// <reference types="vite/client" />
import type { TestConvex as TestConvexOf, convexTest } from "convex-test";
import betterAuthSchema from "../node_modules/@convex-dev/better-auth/dist/component/schema.js";
import { isJsonObjectValue, parseOptionalString } from "@workspace/runtime/json";
import type { UserIdentity } from "convex/server";
import { components } from "./_generated/api";
import { createAuth } from "./auth";
import type schema from "./schema";
import type { BookingStartResult } from "../src/bookingRules";

/**
 * Imports eagerly while the test file loads, then hands convex-test the lazy
 * loaders it expects. Lazy globs made the first convex-test call in each file
 * import every module inside the test body, which could exceed the test
 * timeout when CI runs every workspace's suite in parallel.
 */
function preloaded<TModule>(eager: Record<string, TModule>) {
  return Object.fromEntries(
    Object.entries(eager).map(([path, module]) => [path, () => Promise.resolve(module)]),
  );
}

/**
 * All Convex function modules for convex-test.
 * Matches files with a single extension ending in `s` (ts/js), which
 * excludes *.test.ts and *.d.ts files.
 */
export const modules = preloaded(
  import.meta.glob(
    [
      "./**/*.{js,ts}",
      "!./**/*.test.ts",
      "!./**/*.d.ts",
      "!./test.setup.ts",
      "!./convex.config.ts",
    ],
    {
      eager: true,
    },
  ),
);

/** Module glob for the Better Auth component, needed by every auth-backed test. */
const betterAuthModules = preloaded(
  import.meta.glob(
    [
      "../node_modules/@convex-dev/better-auth/dist/component/**/*.{js,ts}",
      "!../node_modules/@convex-dev/better-auth/dist/component/**/*.test.ts",
      "!../node_modules/@convex-dev/better-auth/dist/component/**/*.d.ts",
      "!../node_modules/@convex-dev/better-auth/dist/component/testProfiles/**",
    ],
    { eager: true },
  ),
);

type TestConvex = ReturnType<typeof convexTest>;
type ComponentSchema = Parameters<TestConvex["registerComponent"]>[1];

export function registerComponents(t: TestConvex) {
  // SAFETY: Test fixture is a subset of the production type.
  t.registerComponent("betterAuth", betterAuthSchema as ComponentSchema, betterAuthModules);
}

/**
 * Signs a user up through Better Auth and returns the result (`user`,
 * `token`, and the `convexToken` the plugin adds).
 */
export async function signUpTestUser(
  t: TestConvex,
  opts: { email: string; headers: HeadersInit | null; name: string },
) {
  return await t.run(async (ctx) => {
    const auth = createAuth(ctx);
    return await auth.api.signUpEmail({
      body: { email: opts.email, name: opts.name, password: TEST_PASSWORD },
      headers: opts.headers ?? undefined,
    });
  });
}

/** The password {@link signUpTestUser} gives every user. */
export const TEST_PASSWORD = "password123";

/**
 * Signs a user up and, when `isAdmin`, flips the flag as one would in the
 * dashboard. Returns the backend as that user calls it.
 */
export async function signedInUser(
  t: TestConvexOf<typeof schema>,
  opts: { email: string; isAdmin: boolean },
) {
  return t.withIdentity(await signedInIdentity(t, opts));
}

/** {@link signedInUser}, answering the user's session identity ({@link sessionIdentity}). */
export async function signedInIdentity(
  t: TestConvexOf<typeof schema>,
  opts: { email: string; isAdmin: boolean },
) {
  const signedUp = await signUpTestUser(t, { email: opts.email, headers: null, name: "User" });
  if (opts.isAdmin) {
    await t.run(async (ctx) => {
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", signedUp.user.id))
        .unique();
      if (!profile) {
        throw new Error("expected a sign-up profile");
      }
      await ctx.db.patch("userProfiles", profile._id, { isAdmin: true });
    });
  }
  return await sessionIdentity(t, signedUp);
}

/**
 * The Convex identity of a signed-up user's session, as its JWT carries
 * it: the user as `subject`, and the Better Auth session as `sessionId`
 * (admin functions check that it still exists, `adminAccess.ts`).
 */
export async function sessionIdentity(
  t: TestConvex,
  signedUp: { token: string | null; user: { id: string } },
) {
  const session: unknown = await t.query(components.betterAuth.adapter.findOne, {
    model: "session",
    where: [{ field: "token", value: signedUp.token ?? "" }],
  });
  const sessionId = isJsonObjectValue(session) ? parseOptionalString(session["_id"]) : null;
  if (sessionId === null) {
    throw new Error("expected the sign-up's session");
  }
  return { sessionId, subject: signedUp.user.id } satisfies Partial<UserIdentity>;
}

/** What `bookings.start` answered, when it must have booked: the booking. */
export async function bookedOf(call: Promise<BookingStartResult>) {
  const result = await call;
  if (result.outcome !== "booked") {
    throw new Error(`expected a booking, got ${JSON.stringify(result.rejection)}`);
  }
  return result.booking;
}

/** What `bookings.start` answered, when it must have refused: why. */
export async function rejectionOf(call: Promise<BookingStartResult>) {
  const result = await call;
  if (result.outcome !== "rejected") {
    throw new Error(`expected a rejection, got booking ${result.booking.reference}`);
  }
  return result.rejection;
}
