import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { ConvexCli, listEnv, removeEnv, setEnv } from "@workspace/convex-cli";
import { Console, Effect, Layer } from "effect";
import { localConvexEnvUpdates, staleLocalEnvNames } from "../src/localDevEnv";

const convexPackageDir = path.resolve(import.meta.dirname, "..");

/**
 * Gives the local anonymous backend every env var it needs, keeping values
 * already valid, and removes stale ones an earlier setup wrote.
 */
export const ensureLocalConvexEnv = Effect.gen(function* () {
  const existing = yield* listEnv;
  const stale = staleLocalEnvNames(existing);
  if (stale.length > 0) {
    yield* removeEnv(stale);
  }
  const updates = localConvexEnvUpdates(existing);

  if (Object.keys(updates).length === 0) {
    yield* Console.log("Convex env already has the required local values.");
    return;
  }
  yield* setEnv(updates);
});

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  ensureLocalConvexEnv.pipe(
    Effect.provide(
      ConvexCli.layer({ cwd: convexPackageDir }).pipe(Layer.provide(NodeServices.layer)),
    ),
    NodeRuntime.runMain,
  );
}
