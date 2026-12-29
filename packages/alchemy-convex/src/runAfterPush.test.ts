/**
 * Alchemy's own engine and Convex providers, with this package's on top. Only
 * Convex's API and the processes are fake.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  DeployKey,
  DeployKeyProvider,
  FunctionsProvider as AlchemyFunctionsProvider,
  Functions,
  fromToken,
  Providers,
} from "@alchemy.run/convex";
import { scratchStack, toEffect } from "@alchemy.run/test/Core";
import type { MakeOptions, ScratchStack } from "@alchemy.run/test/Core";
import { describe, expect, it, vi } from "@effect/vitest";
import { runFunction } from "@workspace/convex-cli";
import { Action } from "alchemy/Action";
import { collection } from "alchemy/Provider";
import { Data, Effect, Layer, Schema, Sink, Stream } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { FunctionsProvider } from "./providers";
import { RunAfterPush } from "./runAfterPush";

const DEPLOYMENT = {
  deploymentName: "happy-otter-123",
  siteUrl: "https://happy-otter-123.convex.site",
  url: "https://happy-otter-123.convex.cloud",
} as const satisfies Record<string, string>;

/** A document's content, which must never show up in a log. */
const PRIVATE = "anna@example.com";

/** What the CLI prints when a push is refused over the stored documents. */
const REFUSED_PUSH = [
  "✖ Schema validation failed.",
  `Document with ID "j570vh0h" in table "users" does not match the schema: Object contains extra field \`${PRIVATE}\`.`,
  `Path: .guests["${PRIVATE}"]`,
  `Object: {"${PRIVATE}": true}`,
  "Validator: v.object({email: v.string(), name: v.string()})",
].join("\n");

/** What it prints when a migration logs a document, then writes one that doesn't fit. */
const FAILED_MIGRATION = [
  `[CONVEX ?(migrations:runAll)] [LOG] '${PRIVATE}'`,
  '✖ Failed to run function "migrations:runAll":',
  "Error: [Request ID: 809062d7046e945f] Server Error",
  `Uncaught Error: Failed to insert or update a document in table "users" because it does not match the schema: Object contains extra field \`${PRIVATE}\` that is not in the validator.`,
  `Object: {email: "${PRIVATE}"}`,
  "Validator: v.object({name: v.string()})",
].join("\n");

const ExitStatus = Data.taggedEnum<ChildProcessSpawner.ExitStatus>();

interface FakeConvex {
  /** Answers `convex <subcommand>`. `undefined` succeeds. */
  cli: (subcommand: string) => { exitCode: number; stderr?: string; stdout?: string } | undefined;
  /** What ran, oldest first. */
  readonly events: Array<string>;
  /** What each live deploy key may do, by its name. */
  readonly keys: Map<string, ReadonlyArray<string>>;
}

const Body = Schema.fromJsonString(
  Schema.Struct({
    allowedActions: Schema.optional(Schema.Array(Schema.String)),
    id: Schema.optional(Schema.String),
    name: Schema.optional(Schema.String),
  }),
);

function answer(convex: FakeConvex, call: { body: typeof Body.Type; path: string }) {
  const { allowedActions = [], id = "", name = "" } = call.body;
  switch (call.path.split("/").at(-1)) {
    case "token_details":
      return Response.json({ name: "test", teamId: 7, type: "teamToken" });
    case "create_deploy_key":
      convex.keys.set(name, allowedActions);
      return Response.json({ deployKey: `prod:${DEPLOYMENT.deploymentName}|${name}` });
    case "delete_deploy_key":
      convex.keys.delete(id);
      return Response.json({});
    case "list_deploy_keys":
      return Response.json(
        Array.from(convex.keys, ([key, actions], index) => ({
          allowedActions: actions,
          creationTime: index,
          id: index,
          name: key,
        })),
      );
    case "list_environment_variables":
      return Response.json({ environmentVariables: {} });
    default:
      throw new Error(`unexpected call: ${call.path}`);
  }
}

function fakeProviders(convex: FakeConvex) {
  const http = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.gen(function* () {
        const web = yield* HttpClientRequest.toWeb(request).pipe(Effect.orDie);
        const text = yield* Effect.promise(() => web.text());
        const body = yield* Schema.decodeEffect(Body)(text || "{}").pipe(Effect.orDie);
        return HttpClientResponse.fromWeb(request, answer(convex, { body, path: url.pathname }));
      }),
    ),
  );
  const processes = Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.sync(() => {
        if (!ChildProcess.isStandardCommand(command)) {
          throw new TypeError("only `convex` is expected to run");
        }
        const args = command.args.map(String).filter((arg) => arg !== "convex");
        const envFile = readFileSync(args[args.indexOf("--env-file") + 1] ?? "", "utf8").trim();
        const actions = convex.keys.get(envFile.split("|")[1] ?? "");
        const isRun = args[0] === "run";
        const subcommand = isRun ? `run ${args[1]}` : `${args[0]}`;
        convex.events.push(isRun ? `${subcommand}, allowed ${actions?.join(" ")}` : subcommand);
        const result = convex.cli(subcommand) ?? {
          exitCode: 0,
          stderr: isRun ? "" : `✔ Deployed Convex functions to ${DEPLOYMENT.url}\n`,
        };
        const exitCode = ChildProcessSpawner.ExitCode(result.exitCode);
        const print = (text = "") => Stream.make(new TextEncoder().encode(text));
        return ChildProcessSpawner.makeHandle({
          all: Stream.empty,
          exitCode: Effect.succeed(exitCode),
          exitStatus: Effect.succeed(ExitStatus.Exited({ code: exitCode })),
          getInputFd: () => Sink.drain,
          getOutputFd: () => Stream.empty,
          isRunning: Effect.succeed(false),
          kill: () => Effect.void,
          pid: ChildProcessSpawner.ProcessId(1),
          stderr: print(result.stderr),
          stdin: Sink.drain,
          stdout: print(result.stdout),
          unref: Effect.succeed(Effect.void),
        });
      }),
    ),
  );
  return FunctionsProvider().pipe(
    Layer.provideMerge(
      Layer.effect(Providers, collection([DeployKey, Functions])).pipe(
        Layer.provide(Layer.merge(DeployKeyProvider(), AlchemyFunctionsProvider())),
      ),
    ),
    Layer.provideMerge(fromToken({ accessToken: "team-token" })),
    Layer.provideMerge(Layer.merge(http, processes)),
  );
}

/** Runs `body` with a stack that pushes, runs a migration, then builds a site with the URLs. */
function withStack(
  body: (context: {
    readonly convex: FakeConvex;
    readonly deploy: ReturnType<ScratchStack["deploy"]>;
  }) => Effect.Effect<void, unknown>,
) {
  const convex: FakeConvex = { cli: () => undefined, events: [], keys: new Map() };
  const test: MakeOptions = { providers: fakeProviders(convex), stage: "test" };
  const stack = scratchStack(test, "test");
  return toEffect(
    Effect.gen(function* () {
      const rootDir = yield* Effect.acquireRelease(
        Effect.sync(() => mkdtempSync(path.join(tmpdir(), "alchemy-convex-test-"))),
        (dir) => Effect.sync(() => rmSync(dir, { force: true, recursive: true })),
      );
      mkdirSync(path.join(rootDir, "node_modules/.bin"), { recursive: true });
      writeFileSync(path.join(rootDir, "node_modules/.bin/convex"), "");
      const deploy = stack.deploy(
        Effect.gen(function* () {
          const functions = yield* Functions("Functions", {
            deployment: DEPLOYMENT,
            memo: false,
            rootDir,
          });
          const urls = yield* RunAfterPush("Migrate", {
            deployment: DEPLOYMENT,
            functions,
            rootDir,
            run: runFunction({
              args: {},
              functionName: "migrations:runAll",
              returns: Schema.Null,
            }),
          });
          const Site = Action("Site", (input: { siteUrl: string; url: string }) =>
            Effect.sync(() => {
              convex.events.push(`site ${input.url} ${input.siteUrl}`);
            }),
          );
          yield* Site({ siteUrl: urls.siteUrl, url: urls.url });
        }),
      );
      yield* body({ convex, deploy });
    }).pipe(Effect.scoped),
    { ...test, state: stack.state },
  );
}

const RUN =
  "run migrations:runAll, allowed deployment:functions:runInternalActions deployment:functions:runInternalMutations deployment:functions:runInternalQueries";
const SITE = `site ${DEPLOYMENT.url} ${DEPLOYMENT.siteUrl}`;

describe("RunAfterPush", () => {
  it.live("runs after every push, with a new key that can only call functions", () =>
    withStack(({ convex, deploy }) =>
      Effect.gen(function* () {
        yield* deploy;
        const [first] = convex.keys.keys();
        yield* deploy;

        // The URLs are the same, so the site has nothing new to deploy.
        expect(convex.events).toStrictEqual(["deploy", RUN, SITE, "deploy", RUN]);
        expect(convex.keys.size).toBe(1);
        expect(convex.keys.has(first ?? "")).toBe(false);
      }),
    ),
  );

  for (const [name, result, shown] of [
    [
      "fails",
      { exitCode: 1, stderr: FAILED_MIGRATION },
      [
        "`convex run migrations:runAll` exited with code 1",
        "[Request ID: 809062d7046e945f]",
        'in table "users"',
        "Validator: v.object({name: v.string()})",
      ],
    ],
    [
      "returns what it should not",
      { exitCode: 0, stderr: `[LOG] '${PRIVATE}'`, stdout: `{"email":"${PRIVATE}"}` },
      ["Could not decode what migrations:runAll returned"],
    ],
  ] as const) {
    it.live(`deploys no site when a function ${name}, and prints no document`, () =>
      withStack(({ convex, deploy }) =>
        Effect.gen(function* () {
          let printed = "";
          yield* Effect.acquireRelease(
            Effect.sync(() =>
              vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
                printed += Buffer.from(chunk).toString();
                return true;
              }),
            ),
            (spy) => Effect.sync(() => spy.mockRestore()),
          );
          convex.cli = (subcommand) => (subcommand === "deploy" ? undefined : result);

          const failure = yield* deploy.pipe(Effect.flip);

          expect(convex.events).toStrictEqual(["deploy", RUN]);
          for (const part of shown) {
            expect(String(failure)).toContain(part);
          }
          expect(`${String(failure)}${JSON.stringify(failure)}${printed}`).not.toContain(PRIVATE);

          convex.cli = () => undefined;
          yield* deploy;
          expect(convex.events.slice(2)).toStrictEqual(["deploy", RUN, SITE]);
          expect(convex.keys.size).toBe(1);
        }).pipe(Effect.scoped),
      ),
    );
  }
});

describe("FunctionsProvider", () => {
  it.live("names the document that stops a push, but doesn't print it", () =>
    withStack(({ convex, deploy }) =>
      Effect.gen(function* () {
        convex.cli = () => ({ exitCode: 1, stderr: REFUSED_PUSH });

        const failure = yield* deploy.pipe(Effect.flip);

        expect(convex.events).toStrictEqual(["deploy"]);
        expect(String(failure)).toContain('Document with ID "j570vh0h" in table "users"');
        expect(`${String(failure)}${JSON.stringify(failure)}`).not.toContain(PRIVATE);
      }),
    ),
  );

  it.live("still shows any other failure, such as a type error", () =>
    withStack(({ convex, deploy }) =>
      Effect.gen(function* () {
        const typeError = "convex/users.ts:3:7 - error TS2322";
        convex.cli = () => ({ exitCode: 1, stderr: typeError });

        const failure = yield* deploy.pipe(Effect.flip);

        expect(String(failure)).toContain(typeError);
      }),
    ),
  );
});
