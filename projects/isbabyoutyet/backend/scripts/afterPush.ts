/**
 * What every deploy (`../../alchemy.run.ts`) runs on a backend once its functions
 * are pushed: pending migrations, the demo logins on previews, and the homepage
 * demo everywhere. Every step is idempotent. A failed photo upload only warns; the
 * next deploy retries it.
 *
 * GitHub shows this repo's logs to everyone, and what a function returns, or why
 * a migration failed, can quote a document. So neither is printed.
 */
import { ConvexCli, previewNameArgs, runFunction } from "@workspace/convex-cli";
import { Console, Effect, Schedule, Schema } from "effect";
import { seedHomepageDemo } from "./seedHomepageDemo";

class MigrationsFailedError extends Schema.TaggedError<MigrationsFailedError>()(
  "MigrationsFailedError",
  { failed: Schema.Array(Schema.String) },
) {
  override get message() {
    return `Migrations failed: ${this.failed.join(", ")}. The Convex dashboard says why.`;
  }
}

class MigrationsTimeoutError extends Schema.TaggedError<MigrationsTimeoutError>()(
  "MigrationsTimeoutError",
  {},
) {
  override get message() {
    return "Migrations did not finish within five minutes";
  }
}

/** `convex run <functionName>` on the `ConvexPreviewName` deployment. */
const run = Effect.fn("run")(function* (functionName: string) {
  yield* Console.log(`convex run ${functionName}`);
  const convex = yield* ConvexCli;
  yield* convex.run(["run", functionName, "{}", ...(yield* previewNameArgs)]);
});

const MigrationStatus = Schema.Struct({
  /** `<name>: <error>` for each. */
  failed: Schema.Array(Schema.String),
  isDone: Schema.Boolean,
});

const migrationStatus = runFunction({
  args: {},
  functionName: "migrations:deploymentStatus",
  returns: MigrationStatus,
}).pipe(
  Effect.flatMap((status) =>
    status.failed.length > 0
      ? Effect.fail(
          new MigrationsFailedError({
            failed: status.failed.map((failure) => failure.replace(/: .*$/su, "")),
          }),
        )
      : Effect.succeed(status),
  ),
);

/** Starts every pending migration, then polls once a second for up to five minutes. */
const runMigrations = Effect.gen(function* () {
  yield* run("migrations:runAll");
  const status = yield* migrationStatus.pipe(
    Effect.repeat({
      schedule: Schedule.spaced("1 second"),
      times: 299,
      until: (current) => current.isDone,
    }),
  );
  if (!status.isDone) {
    return yield* new MigrationsTimeoutError();
  }
});

export const afterPush = Effect.fn("afterPush")(function* (opts: { isPreview: boolean }) {
  yield* runMigrations;
  if (opts.isPreview) {
    yield* run("seed:createDemoLogins");
    yield* run("seed:seedDemoData");
  }
  yield* seedHomepageDemo({ photos: "best-effort" });
});
