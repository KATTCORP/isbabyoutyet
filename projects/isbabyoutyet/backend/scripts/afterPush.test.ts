// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import { Effect, FileSystem, Layer } from "effect";
import { HttpClient } from "effect/http";
import { ChildProcessSpawner } from "effect/process";
import { TestConsole } from "effect/testing";
import { afterPush } from "./afterPush";

const PRIVATE = "anna@example.com";

/** What each function prints; the demo is already complete, so no photo is read. */
function deployTo(opts: { failed: ReadonlyArray<string>; logReaders: "everyone" | "us" }) {
  const convex = fakeConvexCli((call) => {
    switch (call.args[1]) {
      case "homepageDemo:hasCompletePhotoSet":
        return Effect.succeed("true");
      case "migrations:deploymentStatus":
        return Effect.succeed(JSON.stringify({ failed: opts.failed, isDone: true }));
      default:
        return Effect.succeed(`{"Status":"Migration failed: ${PRIVATE}"}`);
    }
  });
  return afterPush({ isPreview: true, logReaders: opts.logReaders }).pipe(
    Effect.provide(
      Layer.mergeAll(
        convex.layer,
        FileSystem.layerNoop({}),
        Layer.succeed(
          ChildProcessSpawner.ChildProcessSpawner,
          ChildProcessSpawner.make(() => Effect.die("unexpected spawn")),
        ),
        Layer.succeed(
          HttpClient.HttpClient,
          HttpClient.make(() => Effect.die("unexpected upload")),
        ),
      ),
    ),
  );
}

describe("afterPush", () => {
  it.effect("shows what functions return only in a log that is ours", () =>
    Effect.gen(function* () {
      yield* deployTo({ failed: [], logReaders: "everyone" });
      const lines = (yield* TestConsole.logLines).join("\n");
      expect(lines).toContain("convex run migrations:runAll");
      expect(lines).toContain("convex run seed:seedDemoData");
      expect(lines).not.toContain(PRIVATE);

      yield* deployTo({ failed: [], logReaders: "us" });
      expect((yield* TestConsole.logLines).join("\n")).toContain(PRIVATE);
    }),
  );

  it.effect("names a failed migration in a public log, but not why it failed", () =>
    Effect.gen(function* () {
      const failed = [`migrations:one: extra field\n${PRIVATE}: x`, "migrations:two: boom"];

      const error = yield* deployTo({ failed, logReaders: "everyone" }).pipe(Effect.flip);

      expect(error.message).toBe(
        "Migrations failed: migrations:one (why: Convex dashboard); migrations:two (why: Convex dashboard)",
      );
    }),
  );
});
