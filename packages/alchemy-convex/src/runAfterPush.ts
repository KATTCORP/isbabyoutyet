import { DeployKey } from "@alchemy.run/convex";
import type { DeploymentAttributes, FunctionsAttributes } from "@alchemy.run/convex";
import { ConvexCli, ConvexCliError, ConvexRunOutputError } from "@workspace/convex-cli";
import { Action } from "alchemy/Action";
import type { InputProps } from "alchemy/Input";
import {
  Clock,
  Duration,
  Effect,
  FileSystem,
  Layer,
  Path,
  Redacted,
  Schema,
  Sink,
  Stdio,
} from "effect";
import { HiddenOutputError } from "./hiddenOutput";

const KEY_LIFETIME = Duration.hours(1);

/** Call functions, and nothing else. Convex makes no key when it doesn't know one of the names. */
const RUN_ACTIONS = [
  "deployment:functions:runInternalActions",
  "deployment:functions:runInternalMutations",
  "deployment:functions:runInternalQueries",
];

interface RunInput {
  readonly deployKey: Redacted.Redacted<string>;
  /** New on every deploy. An action only runs when its input changed, which a new key alone doesn't count as. */
  readonly expiresAt: number;
  readonly siteUrl: string;
  readonly url: string;
}

interface RunAfterPushProps {
  readonly deployment: InputProps<Pick<DeploymentAttributes, "deploymentName" | "siteUrl">>;
  /** The push to wait for. */
  readonly functions: InputProps<Pick<FunctionsAttributes, "url">>;
  /** The `rootDir` of the push. */
  readonly rootDir: string;
  /** Migrations, seeds: calls of `runFunction` from `@workspace/convex-cli`. */
  readonly run: Effect.Effect<unknown, unknown, ConvexCli>;
}

const isCliError = Schema.is(ConvexCliError);
const isRunOutputError = Schema.is(ConvexRunOutputError);

/**
 * Runs Convex functions after every push. The URLs it returns settle once they
 * have succeeded: a site built with them deploys last, and not when one fails.
 */
export const RunAfterPush = Effect.fn("RunAfterPush")(function* (
  id: string,
  props: RunAfterPushProps,
) {
  const expiresAt = (yield* Clock.currentTimeMillis) + Duration.toMillis(KEY_LIFETIME);
  // Another expiry makes another key, so every deploy gets its own and deletes
  // the one before. The key is kept in Alchemy's state, but soon useless there.
  const { value: deployKey } = yield* DeployKey(`${id}Key`, {
    allowedActions: RUN_ACTIONS,
    deployment: props.deployment,
    expiresAt,
  });
  const Run = Action(
    "Convex.RunAfterPush",
    Effect.fnUntraced(function* (input: RunInput) {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const envFile = path.join(yield* fs.makeTempDirectoryScoped(), "deploy.env");
      yield* fs.writeFileString(envFile, `CONVEX_DEPLOY_KEY=${Redacted.value(input.deployKey)}\n`, {
        mode: 0o600,
      });
      yield* props.run.pipe(
        Effect.provide(
          ConvexCli.layer({ cwd: props.rootDir, envFile }).pipe(
            // The CLI prints what functions log, and the document a write failed on.
            Layer.provide(Stdio.layerTest({ stderr: () => Sink.drain })),
          ),
        ),
        Effect.mapError((error) => {
          if (isCliError(error)) {
            return HiddenOutputError.of({ output: error.output, summary: error.message });
          }
          return isRunOutputError(error)
            ? HiddenOutputError.of({
                output: "",
                summary: `Could not decode what ${error.functionName} returned.`,
              })
            : error;
        }),
      );
      return { siteUrl: input.siteUrl, url: input.url };
    }, Effect.scoped),
  );
  return yield* Run(id, {
    deployKey,
    expiresAt,
    siteUrl: props.deployment.siteUrl,
    url: props.functions.url,
  });
});
