import path from "node:path";
import { Deployment, fromDeployment, Functions } from "@alchemy.run/convex";
import { Credentials } from "@distilled.cloud/convex/Credentials";
import { listEnvironmentVariables } from "@distilled.cloud/convex/deployment";
import { getDeployment } from "@distilled.cloud/convex/management";
import type { CreateDeployKeyRequestAllowedActionsItem } from "@distilled.cloud/convex/management";
import type { ConvexCli } from "@workspace/convex-cli";
import { Action } from "alchemy/Action";
import { adopt } from "alchemy/AdoptPolicy";
import type { InputProps } from "alchemy/Input";
import { push as inNamespace } from "alchemy/Namespace";
import { map as mapOutput } from "alchemy/Output";
import type { Output } from "alchemy/Output";
import { protect } from "alchemy/RemovalPolicy";
import type { StackServices } from "alchemy/Stack";
import { Stage } from "alchemy/Stage";
import { Clock, Effect, FileSystem, Option, Redacted, Schema } from "effect";
import { withDeploymentCli } from "./deploymentCli";
import { PRODUCTION_STAGE, requirePreview } from "./requirePreview";

/**
 * What `convex run` may do on production: call functions, and nothing else.
 * Convex makes no key at all when it doesn't know one of the names.
 */
const RUN_ACTIONS: Array<CreateDeployKeyRequestAllowedActionsItem> = [
  "deployment:functions:runInternalActions",
  "deployment:functions:runInternalMutations",
  "deployment:functions:runInternalQueries",
];

/** Work on a deployment through the `ConvexCli` of `@workspace/convex-cli`, whose CLI can reach nothing else. */
export type DeploymentTask = Effect.Effect<unknown, unknown, ConvexCli | StackServices>;

export interface ConvexBackendProps {
  /** Every variable the functions read. Wrap secrets in `Redacted`. */
  readonly env: Record<string, string | Redacted.Redacted<string>>;
  /** Runs after every push, on production too, such as pending migrations. */
  readonly migrate?: DeploymentTask;
  /** Every stage but `prod` gets its own preview deployment, removed with the stage. */
  readonly preview: {
    /** ID of the existing Convex project that holds the previews. */
    readonly projectId: number;
    /** Runs after `migrate`, on previews only. */
    readonly seed?: DeploymentTask;
  };
  /** What the `prod` stage pushes to. It must exist: this package never makes one. */
  readonly production: {
    /** The deployment's name in the Convex dashboard, such as `happy-otter-123`. */
    readonly deploymentName: string;
    /**
     * Names in `env` that may never change, such as `BETTER_AUTH_SECRET` or a key
     * that data is encrypted with. Nothing is deployed unless production already
     * has these very values.
     */
    readonly fixedEnv?: ReadonlyArray<string>;
    /**
     * Custom domain for HTTP actions, as set up in the dashboard.
     * @default the deployment's `.convex.site` URL
     */
    readonly siteUrl?: string;
    /**
     * Custom domain for the Convex API, as set up in the dashboard.
     * @default the deployment's `.convex.cloud` URL
     */
    readonly url?: string;
  };
  /** Absolute path of the folder with `convex/` and a `package.json` that lists `convex`. */
  readonly rootDir: string;
}

/** What a web build needs. */
export interface ConvexBackendUrls {
  /** Serves HTTP actions. */
  readonly siteUrl: Output<string>;
  /** Serves the Convex API. */
  readonly url: Output<string>;
}

interface AfterPush {
  readonly at: number;
  readonly deploymentName: string;
  readonly url: string;
}

/** @internal Exported for tests. */
export class NotProductionError extends Schema.TaggedError<NotProductionError>()(
  "NotProductionError",
  { deploymentName: Schema.String, reason: Schema.String },
) {
  override get message() {
    return `Convex deployment "${this.deploymentName}" ${this.reason}. Nothing was created or changed. Check \`production.deploymentName\`, and that the token is for the right team.`;
  }
}

/** @internal Exported for tests. */
export class FixedEnvError extends Schema.TaggedError<FixedEnvError>()("FixedEnvError", {
  names: Schema.Array(Schema.String),
}) {
  override get message() {
    return `Nothing was changed: ${this.names.join(", ")} may never change on production, and the live value is another one, missing, or hidden by Convex`;
  }
}

/** @internal Exported for tests. */
export class RootDirError extends Schema.TaggedError<RootDirError>()("RootDirError", {
  rootDir: Schema.String,
}) {
  override get message() {
    return `\`rootDir\` must be an absolute path to a folder with \`convex/\` in it, such as \`\${import.meta.dirname}/backend\`: got "${this.rootDir}"`;
  }
}

/**
 * The live production deployment, read on every plan. It is no resource of the
 * stack, so no plan can create, replace or delete it.
 */
const productionDeployment = Effect.fn("productionDeployment")(function* (
  props: ConvexBackendProps,
) {
  const { deploymentName, fixedEnv = [] } = props.production;
  const deployment = yield* getDeployment({ deploymentName }).pipe(
    Effect.catchTag("DeploymentNotFound", () =>
      Effect.fail(new NotProductionError({ deploymentName, reason: "was not found" })),
    ),
  );
  if (deployment.kind !== "cloud" || deployment.deploymentType !== "prod") {
    return yield* new NotProductionError({
      deploymentName,
      reason: `is a ${deployment.deploymentType} deployment, not production`,
    });
  }
  const url = deployment.deploymentUrl;
  if (fixedEnv.length > 0) {
    const { token } = yield* yield* Credentials;
    const { environmentVariables: live } = yield* listEnvironmentVariables({}).pipe(
      Effect.provide(fromDeployment({ token, url })),
    );
    const names = fixedEnv.filter((name) => {
      const wanted = props.env[name];
      return (
        live[name] === undefined ||
        live[name] !== (Redacted.isRedacted(wanted) ? Redacted.value(wanted) : wanted)
      );
    });
    if (names.length > 0) {
      return yield* new FixedEnvError({ names });
    }
  }
  return { deploymentName, url };
});

/**
 * A project's Convex backend: pushes `rootDir` to the existing production
 * deployment on stage `prod`, and to a preview deployment of its own on every
 * other stage. The stack needs this package's `providers()`.
 *
 * The URLs it returns settle once the push, `migrate` and `seed` have all
 * succeeded, so a web app built with them deploys last, and not at all when
 * one of them fails.
 */
export const ConvexBackend = (id: string, props: ConvexBackendProps) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const hasFunctions = yield* fs.exists(path.join(props.rootDir, "convex")).pipe(Effect.orDie);
    // A relative one depends on the folder the command runs in, and could push
    // another project's backend.
    if (!path.isAbsolute(props.rootDir) || !hasFunctions) {
      return yield* Effect.die(new RootDirError({ rootDir: props.rootDir }));
    }
    const isProduction = (yield* Stage) === PRODUCTION_STAGE;
    const deployment = isProduction
      ? // A stack's program can only fail with a `ConfigError`.
        yield* productionDeployment(props).pipe(Effect.orDie)
      : yield* Deployment("Deployment", {
          project: { projectId: props.preview.projectId },
          type: "preview",
        });

    const push = Functions("Functions", {
      deployment,
      env: props.env,
      // Alchemy would only watch `rootDir`, and miss the workspace packages it imports.
      memo: false,
      rootDir: props.rootDir,
    });
    const functions = yield* isProduction
      ? push.pipe(
          // Not even `--adopt` replaces a variable that something else set.
          adopt(false),
          // Deleting this, or moving it to another deployment, would delete the
          // variables it set.
          protect(),
        )
      : push;

    // An action only runs when its input changes: with the time, on every deploy.
    const after = {
      at: yield* Clock.currentTimeMillis,
      deploymentName: deployment.deploymentName,
    } satisfies Omit<InputProps<AfterPush>, "url">;
    let url: Output<string> = functions.url;
    const migrate = props.migrate;
    if (migrate !== undefined) {
      const Migrate = Action(
        "ConvexBackend.Migrate",
        Effect.fnUntraced(function* (input: AfterPush) {
          if (!isProduction) {
            yield* requirePreview(input.deploymentName);
          }
          yield* migrate.pipe(
            withDeploymentCli({
              allowedActions: RUN_ACTIONS,
              deploymentName: input.deploymentName,
              hidesOutput: isProduction,
              rootDir: props.rootDir,
            }),
          );
          return input.url;
        }),
      );
      url = yield* Migrate("Migrate", { ...after, url });
    }
    const seed = props.preview.seed;
    if (seed !== undefined && !isProduction) {
      const Seed = Action(
        "ConvexBackend.Seed",
        Effect.fnUntraced(function* (input: AfterPush) {
          yield* requirePreview(input.deploymentName);
          yield* seed.pipe(
            withDeploymentCli({ deploymentName: input.deploymentName, rootDir: props.rootDir }),
          );
          return input.url;
        }),
      );
      url = yield* Seed("Seed", { ...after, url });
    }

    const domains = isProduction ? props.production : undefined;
    return {
      siteUrl: mapOutput(
        url,
        (settled) => domains?.siteUrl ?? settled.replace(".convex.cloud", ".convex.site"),
      ),
      url: mapOutput(url, (settled) => domains?.url ?? settled),
    } satisfies ConvexBackendUrls;
  }).pipe(
    inNamespace(id),
    // `Convex.providers()` holds them, but only names its resources in its type.
    Effect.provideServiceEffect(
      Credentials,
      Effect.flatMap(
        Effect.serviceOption(Credentials),
        Option.match({
          onNone: () =>
            Effect.die(
              new Error(
                "ConvexBackend needs the `providers()` of @workspace/alchemy-convex in its stack",
              ),
            ),
          onSome: Effect.succeed,
        }),
      ),
    ),
  );
