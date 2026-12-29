// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import type { FakeConvexCli } from "@workspace/convex-cli/testing";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import { Effect, Fiber, FileSystem, Layer } from "effect";
import { HttpClient } from "effect/http";
import { ChildProcessSpawner } from "effect/process";
import { TestClock, TestConsole } from "effect/testing";
import { homepageDemoLocales } from "../src/homepageDemoFeed";
import { afterPush } from "./afterPush";

const PRIVATE = "anna@example.com";

/** A backend where every function succeeds and the homepage demo is complete, but for `answers`. */
function backend(answers: Record<string, string>) {
  const replies = new Map(
    Object.entries({
      "homepageDemo:hasCompletePhotoSet": "true",
      "homepageDemo:refreshAll": JSON.stringify(
        homepageDemoLocales().map((locale) => ({ babyId: "baby", locale, publicId: locale })),
      ),
      "migrations:deploymentStatus": '{"failed":[],"isDone":true}',
      "migrations:runAll": `{"Status":"Migration failed: ${PRIVATE}"}`,
      "seed:createDemoLogins": "",
      "seed:seedDemoData": PRIVATE,
      ...answers,
    }),
  );
  return fakeConvexCli((call) =>
    Effect.succeed(replies.get(call.args[1] ?? "") ?? "unknown function"),
  );
}

function deployTo(convex: FakeConvexCli, opts: { isPreview: boolean }) {
  return afterPush(opts).pipe(
    Effect.provide(
      Layer.mergeAll(
        convex.layer,
        // Photo reads fail, so a seed that needs photos takes its best-effort path.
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

const functionsOf = (convex: FakeConvexCli) => convex.calls.map((call) => call.args[1]);

describe("afterPush", () => {
  it.effect("migrates production and checks its demo, and seeds logins on previews only", () =>
    Effect.gen(function* () {
      const production = backend({});
      yield* deployTo(production, { isPreview: false });
      expect(functionsOf(production)).toStrictEqual([
        "migrations:runAll",
        "migrations:deploymentStatus",
        "homepageDemo:hasCompletePhotoSet",
      ]);

      const preview = backend({ "homepageDemo:hasCompletePhotoSet": "false" });
      yield* deployTo(preview, { isPreview: true });
      expect(functionsOf(preview)).toStrictEqual([
        "migrations:runAll",
        "migrations:deploymentStatus",
        "seed:createDemoLogins",
        "seed:seedDemoData",
        "homepageDemo:hasCompletePhotoSet",
        "homepageDemo:refreshAll",
      ]);
      expect(yield* TestConsole.errorLines).toStrictEqual([
        expect.stringContaining("Homepage demo photos were not stored"),
      ]);
    }),
  );

  it.effect("prints nothing that a function returns", () =>
    Effect.gen(function* () {
      yield* deployTo(backend({}), { isPreview: true });

      const lines = (yield* TestConsole.logLines).join("\n");
      expect(lines).toContain("convex run seed:seedDemoData");
      expect(lines).not.toContain(PRIVATE);
    }),
  );

  it.effect("fails when a migration fails, and names it without saying why", () =>
    Effect.gen(function* () {
      const failed = [`migrations:one: extra field\n${PRIVATE}: x`, "migrations:two: boom"];
      const convex = backend({
        "migrations:deploymentStatus": JSON.stringify({ failed, isDone: true }),
      });

      const error = yield* deployTo(convex, { isPreview: true }).pipe(Effect.flip);

      expect(error.message).toBe(
        "Migrations failed: migrations:one, migrations:two. The Convex dashboard says why.",
      );
      expect(functionsOf(convex)).not.toContain("seed:seedDemoData");
    }),
  );

  it.effect("polls migrations once a second and gives up after five minutes", () =>
    Effect.gen(function* () {
      const convex = backend({ "migrations:deploymentStatus": '{"failed":[],"isDone":false}' });

      const fiber = yield* deployTo(convex, { isPreview: false }).pipe(
        Effect.flip,
        Effect.forkChild,
      );
      yield* TestClock.adjust("5 minutes");
      const error = yield* Fiber.join(fiber);

      expect(error.message).toBe("Migrations did not finish within five minutes");
      expect(
        functionsOf(convex).filter((name) => name === "migrations:deploymentStatus"),
      ).toHaveLength(300);
    }),
  );
});
