// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import dotenv from "dotenv";
import { ConfigProvider, Effect, Layer, Result } from "effect";
import { TestConsole } from "effect/testing";
import { DEV_PERSONAL_DATA_KEY } from "../src/personalDataCrypto";
import { configureVercel } from "./configureVercel";

const SECRETS = {
  BETTER_AUTH_SECRET: "auth-secret-value",
  // Base64 of 32 bytes: what `openssl rand -base64 32` gives.
  PERSONAL_DATA_KEY: btoa("p".repeat(32)),
  RESEND_API_KEY: "resend-secret-value",
} satisfies Record<string, string>;

const { PERSONAL_DATA_KEY: _productionKey, ...secretsWithoutKey } = SECRETS;

const sharedEnv = {
  ...secretsWithoutKey,
  EMAIL_FROM: "hello@example.com",
  VERCEL_BRANCH_URL: "strongbysofie-git-main.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
} satisfies Record<string, string>;

const productionEnv = { ...sharedEnv, ...SECRETS } satisfies Record<string, string>;

/** No `PERSONAL_DATA_KEY`: a preview falls back to the development key. */
const previewEnv = {
  ...sharedEnv,
  VERCEL_BRANCH_URL: "strongbysofie-git-feat-demo.vercel.app",
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "feat/demo",
} satisfies Record<string, string>;

/**
 * A Convex CLI that accepts `env set`, the demo data reset, the course seed
 * (answering that `inserted` courses went in), the bookings seed (answering
 * that `bookings` went in, with the demo seller when any did) and the demo
 * admin seed (answering whether it `created` the account), and dies on
 * anything else.
 */
function fakeConvex(
  seeds: { bookings: number; created: boolean; inserted: number } = {
    bookings: 21,
    created: true,
    inserted: 4,
  },
) {
  // Two batches of old email rows: 500, then 3.
  let deliveryBatches = 0;
  return fakeConvexCli((call) => {
    const command = call.args.slice(0, 2).join(" ");
    if (command === "env set") {
      return Effect.succeed("");
    }
    if (command === "run emailDeliveries:deleteLegacyDeliveries") {
      deliveryBatches += 1;
      return Effect.succeed(
        JSON.stringify(
          deliveryBatches === 1 ? { deleted: 500, more: true } : { deleted: 3, more: false },
        ),
      );
    }
    if (command === "run machines:wakeTimerLoop") {
      // It returns null, for which `convex run` prints nothing.
      return Effect.succeed("");
    }
    if (command === "run bookings:dropLegacyFields") {
      return Effect.succeed(JSON.stringify({ changed: 2 }));
    }
    if (command === "run demoReset:resetDemoData") {
      return Effect.succeed(JSON.stringify({ deleted: 4 }));
    }
    if (command === "run seed:seedPlaceholderCourses") {
      return Effect.succeed(JSON.stringify({ inserted: seeds.inserted }));
    }
    if (command === "run seed:seedDemoBookings") {
      return Effect.succeed(
        JSON.stringify({ bookings: seeds.bookings, seller: seeds.bookings > 0 }),
      );
    }
    if (command === "run seed:seedDemoAdmin") {
      return Effect.succeed(JSON.stringify({ created: seeds.created, email: "test@example.com" }));
    }
    return Effect.die(`unexpected convex ${call.args.join(" ")}`);
  });
}

function configureWith(services: {
  convex: ReturnType<typeof fakeConvex>;
  env: Record<string, string>;
}) {
  return configureVercel.pipe(
    Effect.provide(
      Layer.mergeAll(
        services.convex.layer,
        ConfigProvider.layer(ConfigProvider.fromUnknown(services.env)),
      ),
    ),
  );
}

describe("configureVercel", () => {
  it.effect(
    "production: sets the runtime env through stdin only, drops old email rows and booking fields, and never seeds",
    () =>
      Effect.gen(function* () {
        const convex = fakeConvex();

        yield* configureWith({ convex, env: productionEnv });

        expect(convex.calls.map((call) => call.args)).toStrictEqual([
          ["env", "set", "--force"],
          ["run", "emailDeliveries:deleteLegacyDeliveries", "{}"],
          ["run", "emailDeliveries:deleteLegacyDeliveries", "{}"],
          ["run", "bookings:dropLegacyFields", "{}"],
          ["run", "machines:wakeTimerLoop", "{}"],
        ]);
        expect(yield* TestConsole.logLines).toContain("Deleted 503 old emailDeliveries rows");
        expect(yield* TestConsole.logLines).toContain(
          "Took the old status and receipt off 2 bookings",
        );
        expect(dotenv.parse(convex.calls[0]?.stdin ?? "")).toStrictEqual({
          ...SECRETS,
          EMAIL_FROM: "hello@example.com",
          SITE_URL: "https://strongbysofie.se",
          VERCEL_ENV: "production",
        });
        const argv = convex.calls.map((call) => call.args.join(" ")).join("\n");
        for (const value of Object.values(SECRETS)) {
          expect(argv).not.toContain(value);
        }
      }),
  );

  it.effect(
    "preview: sets the env, empties the demo data, then seeds courses, bookings with a seller, and the demo admin",
    () =>
      Effect.gen(function* () {
        const convex = fakeConvex();

        yield* configureWith({ convex, env: previewEnv });

        expect(convex.calls.map((call) => call.args)).toStrictEqual([
          ["env", "set", "--force", "--preview-name", "feat/demo"],
          ["run", "emailDeliveries:deleteLegacyDeliveries", "{}", "--preview-name", "feat/demo"],
          ["run", "emailDeliveries:deleteLegacyDeliveries", "{}", "--preview-name", "feat/demo"],
          ["run", "bookings:dropLegacyFields", "{}", "--preview-name", "feat/demo"],
          ["run", "machines:wakeTimerLoop", "{}", "--preview-name", "feat/demo"],
          ["run", "demoReset:resetDemoData", "{}", "--preview-name", "feat/demo"],
          ["run", "seed:seedPlaceholderCourses", "{}", "--preview-name", "feat/demo"],
          ["run", "seed:seedDemoBookings", "{}", "--preview-name", "feat/demo"],
          ["run", "seed:seedDemoAdmin", "{}", "--preview-name", "feat/demo"],
        ]);
        // With no key in the Vercel project, a preview gets the development one.
        expect(dotenv.parse(convex.calls[0]?.stdin ?? "")).toMatchObject({
          PERSONAL_DATA_KEY: DEV_PERSONAL_DATA_KEY,
          SITE_URL: "https://strongbysofie-git-feat-demo.vercel.app",
          VERCEL_ENV: "preview",
        });
        const logLines = yield* TestConsole.logLines;
        expect(logLines).toContain("Reset the demo data (4 rows removed)");
        expect(logLines).toContain("Seeded 4 placeholder courses");
        expect(logLines).toContain("Seeded 21 demo bookings");
        expect(logLines).toContain("Saved the demo seller details");
        expect(logLines).toContain("Created the demo admin test@example.com");
      }),
  );

  it.effect("preview: a key set for Preview in the Vercel project is the one used", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();
      const previewKey = btoa("v".repeat(32));

      yield* configureWith({ convex, env: { ...previewEnv, PERSONAL_DATA_KEY: previewKey } });

      expect(dotenv.parse(convex.calls[0]?.stdin ?? "")).toMatchObject({
        PERSONAL_DATA_KEY: previewKey,
      });
    }),
  );

  it.effect("a Resend webhook secret in the Vercel project is set; none, and nothing is", () =>
    Effect.gen(function* () {
      const withSecret = fakeConvex();
      const without = fakeConvex();
      const webhookSecret = "whsec_dGVzdA==";

      yield* configureWith({
        convex: withSecret,
        env: { ...productionEnv, RESEND_WEBHOOK_SECRET: webhookSecret },
      });
      yield* configureWith({ convex: without, env: previewEnv });

      expect(dotenv.parse(withSecret.calls[0]?.stdin ?? "")).toMatchObject({
        RESEND_WEBHOOK_SECRET: webhookSecret,
      });
      expect(withSecret.calls[0]?.args.join(" ")).not.toContain(webhookSecret);
      expect(dotenv.parse(without.calls[0]?.stdin ?? "")).not.toHaveProperty(
        "RESEND_WEBHOOK_SECRET",
      );
    }),
  );

  it.effect("preview: a backend that already has courses and the demo admin is left alone", () =>
    Effect.gen(function* () {
      const convex = fakeConvex({ bookings: 0, created: false, inserted: 0 });

      yield* configureWith({ convex, env: previewEnv });

      const logLines = yield* TestConsole.logLines;
      expect(logLines).toContain("Courses already exist — skipping the placeholder seed");
      expect(logLines).toContain(
        "Bookings already exist, or the demo courses don't — skipping the demo bookings",
      );
      expect(logLines).not.toContain("Saved the demo seller details");
      expect(logLines).toContain(
        "Demo admin test@example.com already exists — made sure it is an admin",
      );
    }),
  );

  it.effect("merge queue: there is no backend to configure", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();

      yield* configureWith({
        convex,
        env: { ...previewEnv, VERCEL_GIT_COMMIT_REF: "gh-readonly-queue/main/pr-280-0a1b2c3d" },
      });

      expect(convex.calls).toStrictEqual([]);
    }),
  );

  it.effect.each([
    "VERCEL_ENV",
    "BETTER_AUTH_SECRET",
    "EMAIL_FROM",
    "RESEND_API_KEY",
    "PERSONAL_DATA_KEY",
  ])("fails before touching Convex when %s is missing", (missing) =>
    Effect.gen(function* () {
      const convex = fakeConvex();
      const env = Object.fromEntries(
        Object.entries(productionEnv).filter(([name]) => name !== missing),
      );

      const result = yield* Effect.result(configureWith({ convex, env }));

      expect(Result.isFailure(result)).toBe(true);
      expect(convex.calls).toStrictEqual([]);
    }),
  );
});
