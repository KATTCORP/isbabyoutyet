#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), then removes the personnummer and address bookings were
 * once stored with (`participantCleanup:removeFromBookings`, on every
 * deployment, production included; it does nothing once they are gone),
 * then, on
 * previews only, removes the Resend secrets
 * (`PRODUCTION_ONLY_ENV`: a preview never talks to Resend, and one deployed
 * before that may still have them), empties the demo data
 * (`demoReset:resetDemoData`, which keeps accounts) and seeds it again: the
 * demo courses, the demo seller details and bookings, and the demo admin
 * (test@example.com / password, which the preview's login form fills in).
 * So every push shows the seed its own code has, whatever an earlier push or
 * a visitor left behind. The env goes first: the bookings seed seals the
 * seller's organisation number and each booking's page token with
 * `PERSONAL_DATA_KEY`. Production is never reset or
 * seeded: Sofie enters real courses there, and a known password must never
 * open its `/admin`.
 * Merge-queue builds have no backend, so there is nothing to configure.
 *
 * Is Baby Out Yet?'s version also runs migrations (`@convex-dev/migrations`);
 * this one has only the one-off cleanup above. Add that step here with the
 * first migration.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import {
  ConvexCli,
  ConvexPreviewName,
  removeEnv,
  runFunction,
  setEnv,
} from "@workspace/convex-cli";
import { Console, Effect, Layer, Option, Schema } from "effect";
import { PRODUCTION_ONLY_ENV, convexRuntimeEnv, vercelDeployment } from "./vercelEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

/** `demoReset:resetDemoData`: every demo row goes, accounts stay. */
const resetDemoData = Effect.gen(function* () {
  const reset = yield* runFunction({
    args: {},
    functionName: "demoReset:resetDemoData",
    returns: Schema.Struct({ deleted: Schema.Number }),
  });
  yield* Console.log(`Reset the demo data (${reset.deleted} rows removed)`);
});

/** `participantCleanup:removeFromBookings`: the personnummer and address old bookings were stored with go. */
const removeParticipantLeftovers = Effect.gen(function* () {
  const removed = yield* runFunction({
    args: {},
    functionName: "participantCleanup:removeFromBookings",
    returns: Schema.Struct({ cleared: Schema.Number }),
  });
  yield* Console.log(
    removed.cleared > 0
      ? `Removed the personnummer and address from ${removed.cleared} bookings`
      : "No booking has a personnummer or address",
  );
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
    yield* removeParticipantLeftovers;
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
