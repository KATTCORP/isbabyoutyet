// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { ConvexCliError } from "@workspace/convex-cli";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import dotenv from "dotenv";
import { Effect } from "effect";
import { TestConsole } from "effect/testing";
import { LOCAL_DEV_CONVEX_ENV } from "../src/localDevEnv";
import { ensureLocalConvexEnv } from "./ensureLocalEnv";

/** A Convex deployment whose `env list` prints `env`. */
function convexWithEnv(env: Record<string, string>) {
  return fakeConvexCli((call) =>
    Effect.succeed(
      call.args.join(" ") === "env list"
        ? Object.entries(env)
            .map(([key, value]) => `${key}=${value}`)
            .join("\n")
        : "",
    ),
  );
}

function envSetInput(calls: ReturnType<typeof convexWithEnv>["calls"]) {
  return calls
    .filter((call) => call.args.join(" ") === "env set --force")
    .map((call) => dotenv.parse(call.stdin ?? ""));
}

describe("ensureLocalConvexEnv", () => {
  it.effect("leaves a complete env alone", () =>
    Effect.gen(function* () {
      const convex = convexWithEnv(LOCAL_DEV_CONVEX_ENV);

      yield* ensureLocalConvexEnv.pipe(Effect.provide(convex.layer));

      expect(convex.calls.map((call) => call.args)).toStrictEqual([["env", "list"]]);
      expect(yield* TestConsole.logLines).toStrictEqual([
        "Convex env already has the required local values.",
      ]);
    }),
  );

  it.effect("removes the old placeholder Resend key, and nothing else", () =>
    Effect.gen(function* () {
      const convex = convexWithEnv({ ...LOCAL_DEV_CONVEX_ENV, RESEND_API_KEY: "placeholder" });

      yield* ensureLocalConvexEnv.pipe(Effect.provide(convex.layer));

      expect(convex.calls.map((call) => call.args)).toStrictEqual([
        ["env", "list"],
        ["env", "remove", "RESEND_API_KEY"],
      ]);
    }),
  );

  it.effect("keeps a Resend key someone set by hand", () =>
    Effect.gen(function* () {
      const convex = convexWithEnv({ ...LOCAL_DEV_CONVEX_ENV, RESEND_API_KEY: "re_by_hand" });

      yield* ensureLocalConvexEnv.pipe(Effect.provide(convex.layer));

      expect(convex.calls.map((call) => call.args)).toStrictEqual([["env", "list"]]);
    }),
  );

  it.effect("sets every local value on a fresh backend", () =>
    Effect.gen(function* () {
      const convex = convexWithEnv({});

      yield* ensureLocalConvexEnv.pipe(Effect.provide(convex.layer));

      expect(envSetInput(convex.calls)).toStrictEqual([{ ...LOCAL_DEV_CONVEX_ENV }]);
    }),
  );

  it.effect("replaces an invalid value", () =>
    Effect.gen(function* () {
      const convex = convexWithEnv({ ...LOCAL_DEV_CONVEX_ENV, SITE_URL: "not-a-url" });

      yield* ensureLocalConvexEnv.pipe(Effect.provide(convex.layer));

      expect(envSetInput(convex.calls)).toStrictEqual([
        { SITE_URL: LOCAL_DEV_CONVEX_ENV.SITE_URL },
      ]);
    }),
  );

  it.effect("stops at the first CLI failure", () =>
    Effect.gen(function* () {
      const failure = new ConvexCliError({
        command: "env list",
        exitCode: 1,
        stderr: "✖ Local backend isn't running.",
        stdout: "",
      });
      const convex = fakeConvexCli(() => Effect.fail(failure));

      const error = yield* ensureLocalConvexEnv.pipe(Effect.flip, Effect.provide(convex.layer));

      expect(error).toStrictEqual(failure);
      expect(convex.calls).toHaveLength(1);
    }),
  );
});
