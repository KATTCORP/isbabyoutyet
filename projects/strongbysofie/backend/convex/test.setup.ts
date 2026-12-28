/// <reference types="vite/client" />
import type { TestConvex as TestConvexOf, convexTest } from "convex-test";
import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { register as registerResend } from "@convex-dev/resend/test";
import { register as registerStateMachines } from "@convex-dev/state-machines/test";
import betterAuthSchema from "../node_modules/@convex-dev/better-auth/dist/component/schema.js";
import { isJsonObjectValue, parseOptionalString } from "@workspace/runtime/json";
import type { UserIdentity } from "convex/server";
import { components, internal } from "./_generated/api";
import { createAuth } from "./auth";
import { JWKS_FIXTURE } from "./jwks.fixture";
import type { FunctionReference } from "convex/server";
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
  // The Resend component (`resendComponent.ts`) and the components it uses.
  registerResend(t, "resend");
  // The booking rate limits (`bookingRateLimiter`).
  registerRateLimiter(t, "rateLimiter");
  // The state machines' history and timers (`machines.ts`), with their Batch Worker.
  registerStateMachines(t);
}

/** How far ahead of the components' document ids {@link keepAppIdsApart} puts the app's. */
const APP_ID_HEAD_START = 500;

/**
 * Moves the app's document ids well ahead of its components'. convex-test
 * numbers each component's documents from the same 10000, and refuses a
 * scheduled function's cancel of a job whose id equals its own, without
 * looking at the component: so when a scheduled `bookingEmail.attempt` (an
 * app job) steps the machine into a timed state, the state machines' Batch
 * Worker cancelling its own sleeping job (a component job with the same
 * number) fails with `ScheduledFunctionCancelingItself`. Real Convex ids
 * never collide; this only keeps the test harness from thinking they do.
 * convex-test never takes an id back, so the inserts are rolled back, not deleted.
 */
export async function keepAppIdsApart(t: TestConvex) {
  const rollBack = new Error("roll the head start's documents back");
  try {
    await t.run(async (ctx) => {
      for (let index = 0; index < APP_ID_HEAD_START; index += 1) {
        await ctx.db.insert("receiptCounters", { next: 0, year: 0 });
      }
      throw rollBack;
    });
  } catch (error) {
    if (error !== rollBack) {
      throw error;
    }
  }
}

/**
 * Gives the backend the signing key a first sign-up would otherwise generate
 * ({@link JWKS_FIXTURE}). A backend that has a key keeps it.
 */
export async function addSigningKey(t: TestConvex) {
  if (await t.query(components.betterAuth.adapter.findOne, { model: "jwks" })) {
    return;
  }
  await t.mutation(components.betterAuth.adapter.create, {
    input: { data: JWKS_FIXTURE, model: "jwks" },
  });
}

/**
 * Signs a user up through Better Auth and returns the result (`user`,
 * `token`, and the `convexToken` the plugin adds).
 */
export async function signUpTestUser(
  t: TestConvex,
  opts: { email: string; headers: HeadersInit | null; name: string },
) {
  await addSigningKey(t);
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

/**
 * {@link signedInUser}, answering the user's session identity ({@link sessionIdentity}).
 * Stores the user, session and profile a sign-up would, without going through
 * Better Auth: each new backend's first sign-up makes an RSA key and hashes a
 * password, about 300 ms per test. The user has no password; tests of signing
 * up or in use {@link signUpTestUser}.
 */
export async function signedInIdentity(
  t: TestConvexOf<typeof schema>,
  opts: { email: string; isAdmin: boolean },
) {
  const now = Date.now();
  const userId = createdId(
    await t.mutation(components.betterAuth.adapter.create, {
      input: {
        data: {
          createdAt: now,
          email: opts.email,
          emailVerified: false,
          name: "User",
          updatedAt: now,
        },
        model: "user",
      },
    }),
  );
  const token = `session-token-of-${userId}`;
  await t.mutation(components.betterAuth.adapter.create, {
    input: {
      data: {
        createdAt: now,
        expiresAt: now + SESSION_LIFETIME_MS,
        token,
        updatedAt: now,
        userId,
      },
      model: "session",
    },
  });
  await t.mutation(internal.profileBootstrap.ensureUserProfileForAuthUserMutation, {
    localeHint: null,
    timeZoneHint: null,
    userId,
  });
  if (opts.isAdmin) {
    await t.run(async (ctx) => {
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();
      if (!profile) {
        throw new Error("expected a sign-up profile");
      }
      await ctx.db.patch("userProfiles", profile._id, { isAdmin: true });
    });
  }
  return await sessionIdentity(t, { token, user: { id: userId } });
}

/** Better Auth's default: a session lasts a week. */
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60_000;

/** The `_id` of a document Better Auth's adapter just created. */
function createdId<TCreated>(created: TCreated) {
  const id = isJsonObjectValue(created) ? parseOptionalString(created["_id"]) : null;
  if (id === null) {
    throw new Error("expected the created document's id");
  }
  return id;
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

/** The Resend component's internal query by Resend's id, which its generated API leaves out. */
type EmailByResendId = FunctionReference<
  "query",
  "internal",
  { resendId: string },
  { _id: string } | null
>;

/**
 * The Resend component's id of the email Resend knows as `resendId`, to
 * read its copy (`components.resend.lib.get`): the app keeps only Resend's.
 */
export async function resendComponentEmailId(t: TestConvex, resendId: string) {
  // SAFETY: `getEmailByResendId` is in `@convex-dev/resend`'s lib.ts; its generated API omits internal functions.
  const lib = components.resend.lib as typeof components.resend.lib & {
    getEmailByResendId: EmailByResendId;
  };
  return (await t.query(lib.getEmailByResendId, { resendId }))?._id ?? "";
}
