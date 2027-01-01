/**
 * What every deploy runs on a backend once its functions are pushed, from
 * Vercel (`configureVercel.ts`) and from Alchemy (`../../alchemy.run.ts`):
 * pending migrations, the demo logins on previews, and the homepage demo
 * everywhere. Every step is idempotent. A failed photo upload only warns; the
 * next deploy retries it.
 */
import { ConvexCli, previewNameArgs, runFunction } from "@workspace/convex-cli";
import { Console, Effect, Schedule, Schema } from "effect";
import { seedHomepageDemo } from "./seedHomepageDemo";

class MigrationsFailedError extends Schema.TaggedError<MigrationsFailedError>()(
  "MigrationsFailedError",
  { failed: Schema.Array(Schema.String) },
) {
  override get message() {
    return `Migrations failed: ${this.failed.join("; ")}`;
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

/**
 * Who can read this deploy's log. GitHub shows this repo's to everyone, and
 * what a function returns, or why a migration failed, can quote a document.
 */
type LogReaders = "everyone" | "us";

/** `convex run <functionName>` on the `ConvexPreviewName` deployment, showing us what it returns. */
const runAndLog = Effect.fn("runAndLog")(function* (opts: {
  functionName: string;
  logReaders: LogReaders;
}) {
  yield* Console.log(`convex run ${opts.functionName}`);
  const convex = yield* ConvexCli;
  const stdout = yield* convex.run(["run", opts.functionName, "{}", ...(yield* previewNameArgs)]);
  if (opts.logReaders === "us" && stdout.trim().length > 0) {
    yield* Console.log(stdout.trim());
  }
});

const MigrationStatus = Schema.Struct({
  /** `<name>: <error>` for each. */
  failed: Schema.Array(Schema.String),
  isDone: Schema.Boolean,
});

const migrationStatus = Effect.fn("migrationStatus")(function* (logReaders: LogReaders) {
  const status = yield* runFunction({
    args: {},
    functionName: "migrations:deploymentStatus",
    returns: MigrationStatus,
  });
  if (status.failed.length === 0) {
    return status;
  }
  return yield* new MigrationsFailedError({
    failed:
      logReaders === "us"
        ? status.failed
        : status.failed.map((failure) => failure.replace(/: .*$/su, " (why: Convex dashboard)")),
  });
});

/** Starts every pending migration, then polls once a second for up to five minutes. */
const runMigrations = Effect.fn("runMigrations")(function* (logReaders: LogReaders) {
  yield* runAndLog({ functionName: "migrations:runAll", logReaders });
  const status = yield* migrationStatus(logReaders).pipe(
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

export const afterPush = Effect.fn("afterPush")(function* (opts: {
  isPreview: boolean;
  logReaders: LogReaders;
}) {
  yield* runMigrations(opts.logReaders);
  if (opts.isPreview) {
    yield* runAndLog({ functionName: "seed:createDemoLogins", logReaders: opts.logReaders });
    yield* runAndLog({ functionName: "seed:seedDemoData", logReaders: opts.logReaders });
  }
  yield* seedHomepageDemo({ photos: "best-effort" });
});
