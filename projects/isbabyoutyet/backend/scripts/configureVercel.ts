#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log), then migrates and seeds (`afterPush.ts`). Merge-queue builds
 * have no backend, so there is nothing to configure.
 */
import path from "node:path";
import { NodeRuntime } from "@effect/platform-node";
import { ConvexPreviewName, setEnv } from "@workspace/convex-cli";
import { Console, Effect, Option } from "effect";
import { afterPush } from "./afterPush";
import { homepageDemoSeedLayer } from "./seedHomepageDemo";
import { ConvexRuntimeConfig, vercelDeployment } from "./vercelEnv";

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
    yield* afterPush({ isPreview: deployment.isPreview, logReaders: "us" });
  }).pipe(
    Effect.provideService(
      ConvexPreviewName,
      plan.kind === "preview" ? Option.some(plan.previewName) : Option.none(),
    ),
  );
});

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  configureVercel.pipe(Effect.provide(homepageDemoSeedLayer), NodeRuntime.runMain);
}
