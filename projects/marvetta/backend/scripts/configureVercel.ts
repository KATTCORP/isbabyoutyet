#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), then, on previews only, seeds the test coaches
 * (`seed:seedDemoCoaches`). Both steps are idempotent, so each deploy runs
 * them. Production is never seeded. Merge-queue builds have no backend, so
 * there is nothing to configure.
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
    // After `setEnv`: sign-up needs the deployment's COACH_INVITE_CODE.
    if (deployment.isPreview) {
      yield* seedDemoCoaches;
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
