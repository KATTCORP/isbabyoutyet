/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { vi } from "vitest";
import type { StudioErrorCode } from "../src/errors";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { OfferingInput } from "./offerings";
import schema from "./schema";
import { makeResource } from "./test.resource";
import type { BookingCustomer } from "./validators";
import betterAuthSchema from "../node_modules/@convex-dev/better-auth/dist/component/schema.js";
import migrationsSchema from "../node_modules/@convex-dev/migrations/dist/component/schema.js";
import { INVITE_CODE_FIELD } from "../src/coachInvite";
import { createAuth } from "./auth";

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

/** Module glob for the migrations component (`migrations.ts`). */
const migrationsModules = preloaded(
  import.meta.glob(
    [
      "../node_modules/@convex-dev/migrations/dist/component/**/*.{js,ts}",
      "!../node_modules/@convex-dev/migrations/dist/component/**/*.test.ts",
      "!../node_modules/@convex-dev/migrations/dist/component/**/*.d.ts",
    ],
    { eager: true },
  ),
);

type TestConvex = ReturnType<typeof convexTest>;
type ComponentSchema = Parameters<TestConvex["registerComponent"]>[1];

export function registerComponents(t: TestConvex) {
  // SAFETY: Test fixture is a subset of the production type.
  t.registerComponent("betterAuth", betterAuthSchema as ComponentSchema, betterAuthModules);
  // SAFETY: Test fixture is a subset of the production type.
  t.registerComponent("migrations", migrationsSchema as ComponentSchema, migrationsModules);
}

/** The invite code `vitest.config.ts` gives the test deployment. */
export const TEST_INVITE_CODE = "test-invite-code";

type SignUpBodyWithInvite = Record<typeof INVITE_CODE_FIELD, string> & {
  email: string;
  name: string;
  password: string;
};

/**
 * Signs a coach up through Better Auth with the test invite code and returns
 * the result (`user`, `token`, and the `convexToken` the plugin adds).
 */
export async function signUpTestCoach(
  t: TestConvex,
  opts: { email: string; headers: HeadersInit | null; name: string },
) {
  // Better Auth types the body without extra keys, but its schema accepts
  // them, and the invite hook reads this one.
  const body: SignUpBodyWithInvite = {
    email: opts.email,
    [INVITE_CODE_FIELD]: TEST_INVITE_CODE,
    name: opts.name,
    password: TEST_PASSWORD,
  };
  return await t.run(async (ctx) => {
    const auth = createAuth(ctx);
    return await auth.api.signUpEmail({ body, headers: opts.headers ?? undefined });
  });
}

/** The password {@link signUpTestCoach} gives every coach. */
export const TEST_PASSWORD = "password123";

/** A convex-test backend with this app's schema, modules and components. */
export function setupBackend() {
  const t = convexTest(schema, modules);
  registerComponents(t);
  return t;
}

export type TestBackend = ReturnType<typeof setupBackend>;

/**
 * Freezes `Date.now()` (and only the clock, so convex-test's own timers
 * still run) at `iso` until disposed. `now` is that instant.
 */
export function frozenClock(iso: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(iso));
  return makeResource({ now: Date.parse(iso) }, () => {
    vi.useRealTimers();
  });
}

/** Moves a frozen clock to `iso`. */
export function setClock(iso: string): number {
  vi.setSystemTime(new Date(iso));
  return Date.parse(iso);
}

/**
 * A signed-in coach (identity `subject` is the Better Auth user id) who has
 * just created a Stockholm studio. Studio functions only need the identity
 * and the membership row, not a Better Auth user.
 */
export type CoachStudio = {
  coach: ReturnType<TestBackend["withIdentity"]>;
  placeholderId: string;
  studioId: Id<"studios">;
  suggestedHandle: string | null;
};

export async function coachWithStudio(
  t: TestBackend,
  opts: { name: string; subject: string },
): Promise<CoachStudio> {
  const coach = t.withIdentity({ subject: opts.subject });
  const created = await coach.mutation(api.studios.create, {
    currency: "SEK",
    defaultLocale: "sv",
    languages: ["sv", "en-GB"],
    name: opts.name,
    timeZone: "Europe/Stockholm",
  });
  return { coach, ...created };
}

/** Editor input for an offering, with sensible defaults. */
export function offeringInput(overrides: Partial<OfferingInput>): OfferingInput {
  return {
    capacity: 10,
    description: { en: "Description", sv: "Beskrivning" },
    durationMinutes: 60,
    level: "allLevels",
    priceOre: 20_000,
    summary: { en: "Summary", sv: "Sammanfattning" },
    tags: [],
    title: { en: "Class", sv: "Klass" },
    weekly: null,
    ...overrides,
  };
}

/**
 * The `code` a rejected call's `ConvexError` carries (`"resolved"` if it
 * didn't reject): `expect(await errorCode(call)).toBe("FORBIDDEN")`.
 */
export async function errorCode(promise: Promise<unknown>): Promise<StudioErrorCode | string> {
  return await promise.then(
    () => "resolved",
    (error: { data?: { code?: StudioErrorCode } }) => error.data?.code ?? String(error),
  );
}

export function bookingCustomer(overrides: Partial<BookingCustomer>): BookingCustomer {
  return {
    email: "client@example.com",
    locale: "sv",
    marketingConsent: false,
    name: "Klient Klientsson",
    ...overrides,
  };
}
