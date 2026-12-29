/** `node cloudflare.ts plan|announce|comment`, run by `.github/workflows/cloudflare.yml`. */
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { cloudflare } from "./cloudflareDeploys.ts";
import { Git } from "./vercelIgnore.ts";

cloudflare(process.argv[2]).pipe(
  Effect.provide(
    Layer.merge(FetchHttpClient.layer, Git.layer).pipe(Layer.provideMerge(NodeServices.layer)),
  ),
  // It reports its own errors, to stderr: Effect's log goes to stdout.
  NodeRuntime.runMain({ disableErrorReporting: true }),
);
