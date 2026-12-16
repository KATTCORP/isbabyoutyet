#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), runs pending migrations and waits for them, then seeds
 * the public demo studio everywhere (`seed:seedDemoStudio`, production
 * included, for the marketing site), and on previews only the test coaches
 * and their studios (`seed:seedDemoCoaches`, then `seed:seedShowcase`).
 * Every step is idempotent, so each deploy runs them. Merge-queue builds
 * have no backend, so there is nothing to configure.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import {
  ConvexCli,
  ConvexPreviewName,
  previewNameArgs,
  runFunction,
  setEnv,
} from "@workspace/convex-cli";
import { Console, Effect, Layer, Option, Schedule, Schema } from "effect";
import { ConvexRuntimeConfig, vercelDeployment } from "./vercelEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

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

const migrationStatus = runFunction({
  args: {},
  functionName: "migrations:deploymentStatus",
  returns: Schema.Struct({ failed: Schema.Array(Schema.String), isDone: Schema.Boolean }),
}).pipe(
  Effect.flatMap((status) =>
    status.failed.length > 0
      ? Effect.fail(new MigrationsFailedError({ failed: status.failed }))
      : Effect.succeed(status),
  ),
);

/**
 * `migrations:runAll`, then polls `migrations:deploymentStatus` once a
 * second for up to five minutes. Before the seeds: they expect migrated rows.
 */
const runMigrations = Effect.gen(function* () {
  // `convex run` prints nothing for a null result, so there is nothing to decode.
  const convex = yield* ConvexCli;
  yield* convex.run(["run", "migrations:runAll", "{}", ...(yield* previewNameArgs)]);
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
  yield* Console.log("Migrations: done");
});

/** `seed:seedDemoStudio`: the marketing site's demo studio, in every environment. */
const seedDemoStudio = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedDemoStudio",
    returns: Schema.Struct({
      created: Schema.Boolean,
      handle: Schema.String,
      reset: Schema.Literals(["reset", "skipped"]),
    }),
  });
  const reset = seeded.reset === "reset" ? "reset to its seed" : "in use, reset skipped";
  yield* Console.log(
    `Demo studio /${seeded.handle}: ${seeded.created ? "created" : "found"}, ${reset}`,
  );
});

/** `seed:seedShowcase`: the test coaches' studios (after the coaches exist). */
const seedShowcase = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedShowcase",
    returns: Schema.Struct({ created: Schema.Number, total: Schema.Number }),
  });
  yield* Console.log(`Showcase studios: ${seeded.created} created, ${seeded.total} in total`);
});

/** `seed:seedDemoCoaches`: the test coaches the login page's picker lists. */
const seedDemoCoaches = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedDemoCoaches",
    returns: Schema.Struct({ created: Schema.Number, total: Schema.Number }),
  });
  yield* Console.log(`Test coaches: ${seeded.created} created, ${seeded.total} in total`);
});

export const configureVercel = Effect.gen(function* () {
  const deployment = yield* vercelDeployment;
  const plan = deployment.plan;
  if (plan.kind === "merge-queue") {
    return yield* Console.log("GitHub merge queue — no Convex backend to configure");
  }
  const runtime = yield* ConvexRuntimeConfig;

  yield* Effect.gen(function* () {
    yield* setEnv({
      ...runtime,
      SITE_URL: deployment.siteUrl,
      VERCEL_ENV: deployment.isPreview ? "preview" : "production",
    });
    yield* runMigrations;
    yield* seedDemoStudio;
    // After `setEnv`: sign-up needs the deployment's COACH_INVITE_CODE.
    if (deployment.isPreview) {
      yield* seedDemoCoaches;
      yield* seedShowcase;
    }
  }).pipe(
    Effect.provideService(
      ConvexPreviewName,
      plan.kind === "preview" ? Option.some(plan.previewName) : Option.none(),
    ),
  );
});

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  configureVercel.pipe(
    Effect.provide(
      ConvexCli.layer({ cwd: convexPackageDir }).pipe(Layer.provideMerge(NodeServices.layer)),
    ),
    NodeRuntime.runMain,
  );
}
