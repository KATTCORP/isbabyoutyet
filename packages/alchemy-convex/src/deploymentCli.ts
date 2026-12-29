import { randomBytes } from "node:crypto";
import { createDeployKey, deleteDeployKey } from "@distilled.cloud/convex/management";
import { policy as retryPolicy, throttlingOptions } from "@distilled.cloud/convex/Retry";
import { NodeStdio } from "@effect/platform-node";
import { ConvexCli } from "@workspace/convex-cli";
import { Clock, Duration, Effect, FileSystem, Layer, Path, Redacted } from "effect";

const KEY_LIFETIME = Duration.hours(1);

/**
 * Alchemy's own policy for a create: only when throttled. Convex may have made
 * the key before it answered 5xx, and a second try would leave that one behind.
 */
const createOnce = retryPolicy({
  ...throttlingOptions,
  backoff: { baseMs: 1000, capMs: 5000, factor: 2, jitterMs: 50, maxRetries: 6 },
});

/**
 * Runs an effect with a `ConvexCli` that can only reach one deployment. Its
 * deploy key is made for this run, allows `allowedActions` alone (every action
 * the token has, when left out), and is deleted when the effect ends.
 */
export const withDeploymentCli =
  (options: {
    readonly allowedActions?: Array<string>;
    readonly deploymentName: string;
    readonly rootDir: string;
  }) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.acquireUseRelease(
      Effect.gen(function* () {
        const name = yield* Effect.sync(() => `alchemy-convex-${randomBytes(4).toString("hex")}`);
        const { deployKey } = yield* createDeployKey({
          allowedActions: options.allowedActions,
          deploymentName: options.deploymentName,
          expiresAt: (yield* Clock.currentTimeMillis) + Duration.toMillis(KEY_LIFETIME),
          name,
        }).pipe(createOnce);
        return { deployKey, name };
      }),
      ({ deployKey }) =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem;
          const path = yield* Path.Path;
          const envFile = path.join(
            yield* fs.makeTempDirectoryScoped({ prefix: "alchemy-convex-" }),
            "deploy.env",
          );
          yield* fs.writeFileString(envFile, `CONVEX_DEPLOY_KEY=${Redacted.value(deployKey)}\n`, {
            mode: 0o600,
          });
          return yield* effect.pipe(
            Effect.provide(
              ConvexCli.layer({ cwd: path.resolve(options.rootDir), envFile }).pipe(
                Layer.provide(NodeStdio.layer),
              ),
            ),
          );
        }).pipe(Effect.scoped),
      ({ name }) =>
        deleteDeployKey({ deploymentName: options.deploymentName, id: name }).pipe(
          Effect.catch((error) =>
            Effect.logWarning(
              `Could not delete deploy key ${name} of ${options.deploymentName} (${error.message}). It expires within ${Duration.format(KEY_LIFETIME)}.`,
            ),
          ),
        ),
    );
