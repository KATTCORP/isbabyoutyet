#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), then, on previews only, seeds the placeholder courses into
 * an empty `courses` table. Every step is idempotent, so each deploy runs
 * all of them. Production is never seeded: Sofie enters real courses there.
 * Merge-queue builds have no backend, so there is nothing to configure.
 *
 * Is Baby Out Yet?'s version also runs migrations; add that step here with
 * the first migration.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { ConvexCli, ConvexPreviewName, runFunction, setEnv } from "@workspace/convex-cli";
import { Console, Effect, Layer, Option, Schema } from "effect";
import { ConvexRuntimeConfig, vercelDeployment } from "./vercelEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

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
    if (deployment.isPreview) {
      yield* seedPlaceholderCourses;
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
