/**
 * Convex Cloud in memory: its two HTTP APIs, and its CLI at the process
 * boundary. The providers under test are the real ones, on top of these.
 */
import { readFileSync } from "node:fs";
import {
  Deployment,
  DeploymentProvider as AlchemyDeploymentProvider,
  fromToken,
  Functions,
  FunctionsProvider as AlchemyFunctionsProvider,
  Project,
  ProjectProvider,
  Providers,
} from "@alchemy.run/convex";
import { scratchStack, toEffect } from "@alchemy.run/test/Core";
import type { MakeOptions, ScratchStack } from "@alchemy.run/test/Core";
import { collection } from "alchemy/Provider";
import { Data, Effect, Layer, Schema, Sink, Stream } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import type { PlatformDeploymentResponse } from "@distilled.cloud/convex/management";
import { DeploymentProvider } from "../deploymentProvider";
import { FunctionsProvider } from "../functionsProvider";

const ExitStatus = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();
const encoder = new TextEncoder();
const TEAM_ID = 7;

export interface FakeDeployment {
  readonly env: Record<string, string>;
  readonly projectId: number;
  reference: string;
  type: "dev" | "preview" | "prod";
}

/** Deployments by name. */
export type FakeDeployments = Record<string, FakeDeployment>;

/** One run of the CLI, by the deployment its key is for. */
interface CliRun {
  readonly args: ReadonlyArray<string>;
  readonly deploymentName: string;
}

interface CliResult {
  readonly exitCode: number;
  readonly output: string;
}

export interface FakeConvex {
  /** Answers a CLI run. `undefined` succeeds. */
  cli: (run: CliRun) => CliResult | undefined;
  /** The project's default variables. */
  readonly defaults: Record<string, string>;
  readonly deployments: Map<string, FakeDeployment>;
  /** Called with the path of every API call, once it is answered. */
  onAnswer: (path: string) => void;
  /** Answers an API call that did its work with this status, when it returns one. */
  statusOf: (call: {
    readonly name: string | undefined;
    readonly path: string;
  }) => number | undefined;
  /** Everything that wrote to Convex, oldest first: API calls and CLI runs. */
  readonly writes: Array<string>;
}

/** The request fields the fake reads. */
const Body = Schema.Struct({
  allowedActions: Schema.optional(Schema.Array(Schema.String)),
  changes: Schema.optional(
    Schema.Array(Schema.Struct({ name: Schema.String, value: Schema.NullOr(Schema.String) })),
  ),
  deploymentType: Schema.optional(Schema.Literals(["dev", "preview", "prod"])),
  name: Schema.optional(Schema.String),
  reference: Schema.optional(Schema.String),
  type: Schema.optional(Schema.String),
});
type Body = typeof Body.Type;

function describeDeployment(name: string, deployment: FakeDeployment) {
  return {
    class: "s16",
    createTime: 0,
    deploymentType: deployment.type,
    deploymentUrl: `https://${name}.convex.cloud`,
    id: 1,
    isDefault: deployment.type === "prod",
    kind: "cloud",
    name,
    projectId: deployment.projectId,
    reference: deployment.reference,
    region: "aws-eu-west-1",
  } satisfies PlatformDeploymentResponse;
}

/** Every action a deploy key can allow, from Convex's Management API. */
const DEPLOY_KEY_ACTIONS: ReadonlySet<string> = new Set([
  "deployment:deploy",
  "deployment:env:view",
  "deployment:env:write",
  "deployment:pause",
  "deployment:unpause",
  "deployment:logs:view",
  "deployment:metrics:view",
  "deployment:integrations:view",
  "deployment:integrations:write",
  "deployment:data:view",
  "deployment:data:write",
  "deployment:backups:view",
  "deployment:backups:create",
  "deployment:backups:download",
  "deployment:backups:delete",
  "deployment:backups:import",
  "deployment:functions:actAsUser",
  "deployment:functions:runInternalQueries",
  "deployment:functions:runInternalMutations",
  "deployment:functions:runInternalActions",
  "deployment:functions:runTestQuery",
  "deployment:auditLog:view",
  "deployment:usageLimits:view",
  "deployment:usageLimits:write",
  "deployment:usage:view",
  "deployment:aiGateway:use",
  "deployment:backups:configureSchedule",
  "deployment:backups:disableSchedule",
  "deployment:integrations:createIdentityToken",
]);

/** Convex answers `[status, body]`. */
type Answer = readonly [status: number, body: unknown];
const NOT_FOUND: Answer = [404, { code: "DeploymentNotFound", message: "not found" }];

function answerManagement(
  convex: FakeConvex,
  call: { body: Body; method: string; path: string; url: URL },
): Answer {
  const { body, method, path, url } = call;
  if (path === "/token_details") {
    return [200, { name: "test", teamId: TEAM_ID, type: "teamToken" }];
  }
  if (method !== "GET") {
    convex.writes.push(`${method} ${path}`);
  }
  const inProject = /^\/projects\/(\d+)\/(\w+)$/.exec(path);
  if (inProject) {
    const projectId = Number(inProject[1]);
    if (inProject[2] === "list_default_environment_variables") {
      const items = Object.entries(convex.defaults).map(([name, value]) => ({
        deploymentTypes: ["prod"],
        name,
        value,
      }));
      return [200, { items, pagination: { hasMore: false } }];
    }
    if (inProject[2] === "create_deployment") {
      const name = `fresh-${convex.deployments.size}`;
      const created: FakeDeployment = {
        env: {},
        projectId,
        reference: `preview/${body.reference}`,
        type: body.type === "preview" ? "preview" : "prod",
      };
      convex.deployments.set(name, created);
      return [200, describeDeployment(name, created)];
    }
    const found = [...convex.deployments].find(
      ([, deployment]) =>
        deployment.projectId === projectId &&
        (url.searchParams.get("defaultProd") === "true"
          ? deployment.type === "prod"
          : deployment.reference === url.searchParams.get("reference")),
    );
    return found ? [200, describeDeployment(...found)] : NOT_FOUND;
  }
  const [, name = "", action] = /^\/deployments\/([\w-]+)(?:\/(\w+))?$/.exec(path) ?? [];
  const deployment = convex.deployments.get(name);
  if (deployment === undefined) {
    return NOT_FOUND;
  }
  if (method === "PATCH") {
    deployment.type = body.deploymentType ?? deployment.type;
    deployment.reference = body.reference ?? deployment.reference;
  }
  if (action === undefined) {
    return [200, describeDeployment(name, deployment)];
  }
  if (action === "create_deploy_key") {
    const unknown = body.allowedActions?.find((allowed) => !DEPLOY_KEY_ACTIONS.has(allowed));
    if (unknown !== undefined) {
      return [
        400,
        { code: "BadJsonBody", message: `allowedActions: ${unknown} is not a deployment action` },
      ];
    }
    return [200, { deployKey: `${deployment.type}:${name}|key-of-${name}` }];
  }
  if (action === "delete") {
    convex.deployments.delete(name);
  }
  return [200, {}];
}

function answerDeployment(
  convex: FakeConvex,
  call: { body: Body; name: string; path: string },
): Answer {
  const deployment = convex.deployments.get(call.name);
  if (deployment === undefined) {
    return [404, { code: "NotFound", message: "not found" }];
  }
  if (call.path === "/api/v1/list_environment_variables") {
    return [200, { environmentVariables: { ...deployment.env } }];
  }
  if (call.path === "/api/v1/update_environment_variables") {
    for (const { name, value } of call.body.changes ?? []) {
      convex.writes.push(`${call.name}: env ${value === null ? "remove" : "set"} ${name}`);
      if (value === null) {
        Reflect.deleteProperty(deployment.env, name);
      } else {
        deployment.env[name] = value;
      }
    }
    return [200, {}];
  }
  return [500, { code: "Unexpected", message: call.path }];
}

function httpLayer(convex: FakeConvex) {
  return Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.gen(function* () {
        const web = yield* HttpClientRequest.toWeb(request).pipe(Effect.orDie);
        const text = yield* Effect.promise(() => web.text());
        const body = yield* Schema.decodeEffect(Schema.fromJsonString(Body))(text || "{}").pipe(
          Effect.orDie,
        );
        const [status, answer] =
          url.hostname === "api.convex.dev"
            ? answerManagement(convex, {
                body,
                method: request.method,
                path: url.pathname.replace(/^\/v1/, ""),
                url,
              })
            : answerDeployment(convex, {
                body,
                name: url.hostname.replace(".convex.cloud", ""),
                path: url.pathname,
              });
        convex.onAnswer(url.pathname);
        const override = convex.statusOf({ name: body.name, path: url.pathname });
        return HttpClientResponse.fromWeb(
          request,
          override === undefined
            ? Response.json(answer, { status })
            : Response.json({ code: "Fake", message: "fake" }, { status: override }),
        );
      }),
    ),
  );
}

function cliLayer(convex: FakeConvex) {
  return Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.sync(() => {
        if (!ChildProcess.isStandardCommand(command)) {
          throw new TypeError("only `convex` is expected to run");
        }
        const leaked = Object.keys(command.options.env ?? {}).filter((name) =>
          name.startsWith("CONVEX_"),
        );
        if (command.options.env === undefined || leaked.length > 0) {
          throw new Error(`the CLI could pick another deployment: ${leaked.join(", ")}`);
        }
        const words = command.args.map(String);
        const flag = words.indexOf("--env-file");
        const key = readFileSync(words[flag + 1] ?? "", "utf8");
        const deploymentName = /^CONVEX_DEPLOY_KEY=\w+:([\w-]+)\|/.exec(key)?.[1] ?? "";
        const args = words
          .toSpliced(flag, 2)
          .filter((arg) => arg !== "convex")
          .map((arg) => (arg.endsWith(".zip") ? "empty.zip" : arg));
        convex.writes.push(`${deploymentName}: convex ${args.join(" ")}`);
        const result = convex.cli({ args, deploymentName }) ?? {
          exitCode: 0,
          output:
            args[0] === "deploy"
              ? `✔ Deployed Convex functions to https://${deploymentName}.convex.cloud\n`
              : "",
        };
        return ChildProcessSpawner.makeHandle({
          all: Stream.empty,
          exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(result.exitCode)),
          exitStatus: Effect.succeed(
            ExitStatus.Exited({ code: ChildProcessSpawner.ExitCode(result.exitCode) }),
          ),
          getInputFd: () => Sink.drain,
          getOutputFd: () => Stream.empty,
          isRunning: Effect.succeed(false),
          kill: () => Effect.void,
          pid: ChildProcessSpawner.ProcessId(1),
          stderr: Stream.make(encoder.encode(result.output)),
          stdin: Sink.drain,
          stdout: Stream.empty,
          unref: Effect.succeed(Effect.void),
        });
      }),
    ),
  );
}

/** This package's `providers()`, on a fake Convex instead of the network. */
function fakeProviders(convex: FakeConvex) {
  return Layer.merge(DeploymentProvider(), FunctionsProvider()).pipe(
    Layer.provideMerge(
      Layer.effect(Providers, collection([Deployment, Functions, Project])).pipe(
        Layer.provide(
          Layer.mergeAll(
            AlchemyDeploymentProvider(),
            AlchemyFunctionsProvider(),
            ProjectProvider(),
          ),
        ),
      ),
    ),
    Layer.provideMerge(fromToken({ accessToken: "team-token" })),
    Layer.provideMerge(Layer.merge(httpLayer(convex), cliLayer(convex))),
  );
}

export interface StackContext {
  readonly convex: FakeConvex;
  readonly stack: ScratchStack;
  /** The same stack once its state is lost. */
  readonly stackWithoutState: ScratchStack;
}

/** Runs `body` with its own fake Convex, and stacks on `stage` that each have their own state. */
export function withStack(
  options: {
    /** `--adopt` */
    readonly adopt?: boolean;
    readonly deployments: FakeDeployments;
    readonly stage: string;
  },
  body: (context: StackContext) => Effect.Effect<void, unknown>,
) {
  const convex: FakeConvex = {
    cli: () => undefined,
    defaults: {},
    deployments: new Map(Object.entries(options.deployments)),
    onAnswer: () => {},
    statusOf: () => undefined,
    writes: [],
  };
  const test: MakeOptions = {
    adopt: options.adopt,
    providers: fakeProviders(convex),
    stage: options.stage,
  };
  const stack = scratchStack(test, "test");
  return toEffect(body({ convex, stack, stackWithoutState: scratchStack(test, "test") }), {
    ...test,
    state: stack.state,
  });
}
