// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import dotenv from "dotenv";
import { ConfigProvider, Effect, Layer, Result } from "effect";
import { configureVercel } from "./configureVercel";

const productionEnv = {
  VERCEL_BRANCH_URL: "strongbysofie-git-main.vercel.app",
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
  VERCEL_PROJECT_PRODUCTION_URL: "strongbysofie.katt.dev",
} satisfies Record<string, string>;

const previewEnv = {
  ...productionEnv,
  VERCEL_BRANCH_URL: "strongbysofie-git-feat-demo.vercel.app",
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "feat/demo",
} satisfies Record<string, string>;

/** A Convex CLI that accepts `env set` and dies on anything else. */
function fakeConvex() {
  return fakeConvexCli((call) =>
    call.args.slice(0, 2).join(" ") === "env set"
      ? Effect.succeed("")
      : Effect.die(`unexpected convex ${call.args.join(" ")}`),
  );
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
  it.effect("production: sets the site URL and environment through stdin", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();

      yield* configureWith({ convex, env: productionEnv });

      expect(convex.calls.map((call) => call.args)).toStrictEqual([["env", "set", "--force"]]);
      expect(dotenv.parse(convex.calls[0]?.stdin ?? "")).toStrictEqual({
        SITE_URL: "https://strongbysofie.katt.dev",
        VERCEL_ENV: "production",
      });
    }),
  );

  it.effect("preview: configures the branch's backend", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();

      yield* configureWith({ convex, env: previewEnv });

      expect(convex.calls.map((call) => call.args)).toStrictEqual([
        ["env", "set", "--force", "--preview-name", "feat/demo"],
      ]);
      expect(dotenv.parse(convex.calls[0]?.stdin ?? "")).toStrictEqual({
        SITE_URL: "https://strongbysofie-git-feat-demo.vercel.app",
        VERCEL_ENV: "preview",
      });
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

  it.effect("fails before touching Convex when Vercel's system variables are missing", () =>
    Effect.gen(function* () {
      const convex = fakeConvex();
      const env = Object.fromEntries(
        Object.entries(productionEnv).filter(([name]) => name !== "VERCEL_ENV"),
      );

      const result = yield* Effect.result(configureWith({ convex, env }));

      expect(Result.isFailure(result)).toBe(true);
      expect(convex.calls).toStrictEqual([]);
    }),
  );
});
