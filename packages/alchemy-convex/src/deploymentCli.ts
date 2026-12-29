import { randomBytes } from "node:crypto";
import { stripVTControlCharacters } from "node:util";
import { createDeployKey, deleteDeployKey } from "@distilled.cloud/convex/management";
import { policy as retryPolicy, throttlingOptions } from "@distilled.cloud/convex/Retry";
import { NodeStdio } from "@effect/platform-node";
import { ConvexCli, ConvexCliError } from "@workspace/convex-cli";
import {
  Clock,
  Console,
  Duration,
  Effect,
  FileSystem,
  Layer,
  Path,
  Redacted,
  Sink,
  Stdio,
} from "effect";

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
 * What `convex run` says about a failure without quoting a document. A write
 * that doesn't fit the schema is printed whole, and `console.log` can hold
 * anything.
 */
const SAFE_LINES =
  /^✖ Failed to run function "[^"]*"|^✖ You do not have permission to perform this operation \([\w:]+\)|^Error: \[Request ID: \w+\]|^Uncaught Error: Failed to insert or update a document in table "\w+"|^Validator: .*$/gm;

/** A `ConvexCli` that keeps what the CLI prints off the terminal, but for `SAFE_LINES`. */
const hidingOutput = <E, R>(cli: Layer.Layer<ConvexCli, E, R | Stdio.Stdio>) =>
  Layer.effect(
    ConvexCli,
    Effect.gen(function* () {
      const convex = yield* ConvexCli;
      return ConvexCli.of({
        run: (args, options) =>
          convex.run(args, options).pipe(
            Effect.catchTag(
              "ConvexCliError",
              Effect.fnUntraced(function* (error) {
                const { command, exitCode } = error;
                const safe = Array.from(
                  stripVTControlCharacters(error.output).matchAll(SAFE_LINES),
                  ([line]) => line,
                );
                yield* Console.error(
                  [
                    ...safe,
                    "The rest is left out, as it can quote documents. See the deployment's logs in the Convex dashboard.",
                  ].join("\n"),
                );
                return yield* new ConvexCliError({
                  command,
                  exitCode,
                  stderr: safe.join("\n"),
                  stdout: "",
                });
              }),
            ),
          ),
      });
    }),
  ).pipe(
    Layer.provide(cli),
    Layer.provide(
      Layer.effect(
        Stdio.Stdio,
        Effect.map(Stdio.Stdio, (stdio) => Stdio.make({ ...stdio, stderr: () => Sink.drain })),
      ),
    ),
  );

/**
 * Runs an effect with a `ConvexCli` that can only reach one deployment. Its
 * deploy key is made for this run, allows `allowedActions` alone (every action
 * the token has, when left out), and is deleted when the effect ends.
 */
export const withDeploymentCli =
  (options: {
    readonly allowedActions?: Array<string>;
    readonly deploymentName: string;
    /** For real data: GitHub shows this repo's logs to all. */
    readonly hidesOutput?: boolean;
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
          const cli = ConvexCli.layer({ cwd: path.resolve(options.rootDir), envFile });
          return yield* effect.pipe(
            Effect.provide(
              (options.hidesOutput ? hidingOutput(cli) : cli).pipe(Layer.provide(NodeStdio.layer)),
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
