#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), then, on previews only, removes the Resend secrets
 * (`PRODUCTION_ONLY_ENV`: a preview never talks to Resend, and one deployed
 * before that may still have them), empties the demo data
 * (`demoReset:resetDemoData`, which keeps accounts) and seeds it again: the
 * demo courses, the demo seller details and bookings, and the demo admin
 * (test@example.com / password, which the preview's login form fills in).
 * So every push shows the seed its own code has, whatever an earlier push or
 * a visitor left behind. The env goes first: the bookings seed seals
 * personnummer with `PERSONAL_DATA_KEY`. Production is never reset or
 * seeded: Sofie enters real courses there, and a known password must never
 * open its `/admin`.
 * Merge-queue builds have no backend, so there is nothing to configure.
 *
 * Right after the env, on production and previews alike, it starts the data
 * migrations (`migrations:runAll`) and waits up to five minutes for them to
 * finish (`migrations:deploymentStatus`), failing the build when one fails.
 * Each leaves a row already in today's shape alone, so it is quick once
 * they have run.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import {
  ConvexCli,
  ConvexPreviewName,
  previewNameArgs,
  removeEnv,
  runFunction,
  setEnv,
} from "@workspace/convex-cli";
import { Console, Effect, Layer, Option, Schedule, Schema } from "effect";
import { PRODUCTION_ONLY_ENV, convexRuntimeEnv, vercelDeployment } from "./vercelEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

/** A data migration failed (`migrations:deploymentStatus`). */
class MigrationsFailedError extends Schema.TaggedError<MigrationsFailedError>()(
  "MigrationsFailedError",
  { failed: Schema.Array(Schema.String) },
) {
  override get message() {
    return `Migrations failed: ${this.failed.join("; ")}`;
  }
}

/** The data migrations hadn't finished within five minutes. */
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

/** Starts every data migration not yet done (`migrations:runAll`), then polls once a second for up to five minutes. */
const runMigrations = Effect.gen(function* () {
  const convex = yield* ConvexCli;
  yield* Console.log("convex run migrations:runAll");
  const report = yield* convex.run(["run", "migrations:runAll", "{}", ...(yield* previewNameArgs)]);
  if (report.trim().length > 0) {
    yield* Console.log(report.trim());
  }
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
  yield* Console.log("Data migrations done");
});

/** `demoReset:resetDemoData`: every demo row goes, accounts stay. */
const resetDemoData = Effect.gen(function* () {
  const reset = yield* runFunction({
    args: {},
    functionName: "demoReset:resetDemoData",
    returns: Schema.Struct({ deleted: Schema.Number }),
  });
  yield* Console.log(`Reset the demo data (${reset.deleted} rows removed)`);
});

/** `seed:seedPlaceholderCourses`, which only fills an empty table. */
const seedPlaceholderCourses = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedPlaceholderCourses",
    returns: Schema.Struct({ inserted: Schema.Number }),
  });
  yield* Console.log(
    seeded.inserted > 0
      ? `Seeded ${seeded.inserted} placeholder courses`
      : "Courses already exist — skipping the placeholder seed",
  );
});

/**
 * `seed:seedDemoBookings`, which saves the demo seller details when none are
 * saved and fills an empty `bookings` table.
 */
const seedDemoBookings = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedDemoBookings",
    returns: Schema.Struct({ bookings: Schema.Number, seller: Schema.Boolean }),
  });
  yield* Console.log(
    seeded.bookings > 0
      ? `Seeded ${seeded.bookings} demo bookings`
      : "Bookings already exist, or the demo courses don't — skipping the demo bookings",
  );
  if (seeded.seller) {
    yield* Console.log("Saved the demo seller details");
  }
});

/** `seed:seedDemoAdmin`, which creates the demo admin once and keeps it an admin. */
const seedDemoAdmin = Effect.gen(function* () {
  const seeded = yield* runFunction({
    args: {},
    functionName: "seed:seedDemoAdmin",
    returns: Schema.Struct({ created: Schema.Boolean, email: Schema.String }),
  });
  yield* Console.log(
    seeded.created
      ? `Created the demo admin ${seeded.email}`
      : `Demo admin ${seeded.email} already exists — made sure it is an admin`,
  );
});

export const configureVercel = Effect.gen(function* () {
  const deployment = yield* vercelDeployment;
  const plan = deployment.plan;
  if (plan.kind === "merge-queue") {
    return yield* Console.log("GitHub merge queue — no Convex backend to configure");
  }
  const runtime = yield* convexRuntimeEnv(deployment.isPreview);

  yield* Effect.gen(function* () {
    yield* setEnv({
      ...runtime,
      SITE_URL: deployment.siteUrl,
      VERCEL_ENV: deployment.isPreview ? "preview" : "production",
    });
    yield* runMigrations;
    if (deployment.isPreview) {
      yield* removeEnv(PRODUCTION_ONLY_ENV);
      yield* resetDemoData;
      yield* seedPlaceholderCourses;
      yield* seedDemoBookings;
      yield* seedDemoAdmin;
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
