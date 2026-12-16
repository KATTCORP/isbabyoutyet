// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import dotenv from "dotenv";
import { ConfigProvider, Effect, Layer, Result } from "effect";
import { configureVercel } from "./configureVercel";

const SECRETS = {
  BETTER_AUTH_SECRET: "auth-secret-value",
  COACH_INVITE_CODE: "invite-secret-value",
  RESEND_API_KEY: "resend-secret-value",
} satisfies Record<string, string>;

const productionEnv = {
  ...SECRETS,
  EMAIL_FROM: "hello@marvetta.com",
  VERCEL_BRANCH_URL: "marvetta-git-main.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
  VERCEL_PROJECT_PRODUCTION_URL: "marvetta.com",
} satisfies Record<string, string>;

const previewEnv = {
  ...productionEnv,
  VERCEL_BRANCH_URL: "marvetta-git-feat-demo.vercel.app",
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "feat/demo",
  // Preview-only Stripe variables exist on the Vercel project; nothing reads them yet.
  STRIPE_SECRET_KEY: "sk_test_unused",
} satisfies Record<string, string>;

type MigrationStatus = { failed: Array<string>; isDone: boolean };

/**
 * A Convex CLI that accepts `env set`, the migrations (answering with each
 * status in turn) and the seeds (answering that everything was created),
 * and dies on anything else.
 */
function fakeConvex(statuses: ReadonlyArray<MigrationStatus> = [{ failed: [], isDone: true }]) {
  let polls = 0;
  return fakeConvexCli((call) => {
    const command = call.args.slice(0, 2).join(" ");
    if (command === "env set") {
      return Effect.succeed("");
    }
    if (command === "run migrations:runAll") {
      // What `convex run` prints for a function that returns null.
      return Effect.succeed("");
    }
    if (command === "run migrations:deploymentStatus") {
      const status = statuses[Math.min(polls, statuses.length - 1)];
      polls += 1;
      return Effect.succeed(JSON.stringify(status));
    }
    if (command === "run seed:seedDemoCoaches" || command === "run seed:seedShowcase") {
      return Effect.succeed(JSON.stringify({ created: 2, total: 2 }));
    }
    if (command === "run seed:seedDemoStudio") {
      return Effect.succeed(
        JSON.stringify({ created: true, handle: "norrsken-studio", reset: "reset" }),
      );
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
    "production: sets the runtime env through stdin only, and seeds only the demo studio",
    () =>
      Effect.gen(function* () {
        const convex = fakeConvex();

        yield* configureWith({ convex, env: productionEnv });

        expect(convex.calls.map((call) => call.args)).toStrictEqual([
          ["env", "set", "--force"],
          ["run", "migrations:runAll", "{}"],
          ["run", "migrations:deploymentStatus", "{}"],
          ["run", "seed:seedDemoStudio", "{}"],
        ]);
        const stdin = convex.calls[0]?.stdin ?? "";
        expect(dotenv.parse(stdin)).toStrictEqual({
          ...SECRETS,
          EMAIL_FROM: "hello@marvetta.com",
          SITE_URL: "https://marvetta.com",
          VERCEL_ENV: "production",
        });
        const argv = convex.calls.map((call) => call.args.join(" ")).join("\n");
        for (const value of Object.values(SECRETS)) {
          expect(argv).not.toContain(value);
        }
      }),
  );

  it.effect("preview: configures the branch's backend without Stripe, then seeds everything", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();

      yield* configureWith({ convex, env: previewEnv });

      expect(convex.calls.map((call) => call.args)).toStrictEqual([
        ["env", "set", "--force", "--preview-name", "feat/demo"],
        ["run", "migrations:runAll", "{}", "--preview-name", "feat/demo"],
        ["run", "migrations:deploymentStatus", "{}", "--preview-name", "feat/demo"],
        ["run", "seed:seedDemoStudio", "{}", "--preview-name", "feat/demo"],
        ["run", "seed:seedDemoCoaches", "{}", "--preview-name", "feat/demo"],
        ["run", "seed:seedShowcase", "{}", "--preview-name", "feat/demo"],
      ]);
      const env = dotenv.parse(convex.calls[0]?.stdin ?? "");
      expect(env).toMatchObject({
        SITE_URL: "https://marvetta-git-feat-demo.vercel.app",
        VERCEL_ENV: "preview",
      });
      expect(Object.keys(env)).not.toContain("STRIPE_SECRET_KEY");
    }),
  );

  it.effect("fails, before seeding, when a migration failed", () =>
    Effect.gen(function* () {
      const convex = fakeConvex([
        { failed: ["migrations:foldStudioIsShowcase: boom"], isDone: false },
      ]);

      const result = yield* Effect.result(configureWith({ convex, env: productionEnv }));

      expect(Result.isFailure(result)).toBe(true);
      expect(convex.calls.map((call) => call.args[1])).not.toContain("seed:seedDemoStudio");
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

  it.effect("fails before touching Convex when the invite code is missing", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();
      const env = Object.fromEntries(
        Object.entries(productionEnv).filter(([name]) => name !== "COACH_INVITE_CODE"),
      );

      const result = yield* Effect.result(configureWith({ convex, env }));

      expect(Result.isFailure(result)).toBe(true);
      expect(convex.calls).toStrictEqual([]);
    }),
  );
});
