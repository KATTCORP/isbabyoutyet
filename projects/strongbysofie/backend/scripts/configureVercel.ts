#!/usr/bin/env tsx
/**
 * `configure:vercel`: runs on Vercel once `deploy:vercel` has pushed the
 * backend, while the web app builds. It sets the runtime environment
 * variables in one `convex env set` (stdin, so secrets never reach argv or
 * the build log). It is idempotent, so each deploy runs it. Merge-queue
 * builds have no backend, so there is nothing to configure.
 *
 * Is Baby Out Yet?'s version also runs migrations and seeds demo data; this
 * backend has neither yet. Runtime secrets (Swish, Resend) get copied here
 * once the backend reads them.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { ConvexCli, ConvexPreviewName, setEnv } from "@workspace/convex-cli";
import { Console, Effect, Layer, Option } from "effect";
import { vercelDeployment } from "./vercelEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

export const configureVercel = Effect.gen(function* () {
  const deployment = yield* vercelDeployment;
  const plan = deployment.plan;
  if (plan.kind === "merge-queue") {
    return yield* Console.log("GitHub merge queue — no Convex backend to configure");
  }
  yield* setEnv({
    SITE_URL: deployment.siteUrl,
    VERCEL_ENV: deployment.isPreview ? "preview" : "production",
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
