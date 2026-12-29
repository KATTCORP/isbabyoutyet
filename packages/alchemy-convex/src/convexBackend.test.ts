import path from "node:path";
import { runFunction } from "@workspace/convex-cli";
import { Deployment, VariablesOwnedBySomeoneElse } from "@alchemy.run/convex";
import { describe, expect, it, vi } from "@effect/vitest";
import { adopt } from "alchemy/AdoptPolicy";
import { ProtectedResource } from "alchemy/RemovalPolicy";
import { Effect, Redacted, Result, Schema } from "effect";
import { ConvexBackend, FixedEnvError, RootDirError } from "./convexBackend";
import { StoredDocumentsMismatchError } from "./functionsProvider";
import { NotAPreviewError } from "./requirePreview";
import type { FakeConvex, FakeDeployment, FakeDeployments, StackContext } from "./test/fakeConvex";
import { withStack } from "./test/fakeConvex";

const APP_DIR = path.resolve(import.meta.dirname, "test/app");
const PROD = "happy-otter-123";
const PROJECT_ID = 42;
const SECRET = "s3cr3t-value";

function deployment(type: FakeDeployment["type"], env?: Record<string, string>): FakeDeployment {
  return { env: { ...env }, projectId: PROJECT_ID, reference: type, type };
}

const run = (functionName: string) => runFunction({ args: {}, functionName, returns: Schema.Null });

function backend(options?: {
  readonly env?: Record<string, string>;
  readonly fixedEnv?: ReadonlyArray<string>;
  readonly production?: string;
  readonly rootDir?: string;
}) {
  return ConvexBackend("Backend", {
    env: { API_KEY: Redacted.make(SECRET), ...options?.env },
    migrate: run("migrations:runAll"),
    preview: { projectId: PROJECT_ID, seed: run("seed:demo") },
    production: {
      deploymentName: options?.production ?? PROD,
      fixedEnv: options?.fixedEnv,
      siteUrl: "https://actions.example.com",
      url: "https://socket.example.com",
    },
    rootDir: options?.rootDir ?? APP_DIR,
  });
}

/** What was written to `name`, without the keys that every step makes and deletes. */
function writesTo(convex: FakeConvex, name: string) {
  return convex.writes.filter((write) => write.includes(name) && !write.endsWith("_deploy_key"));
}

/** What the CLI prints when a push is refused over the stored documents. */
const SCHEMA_REFUSAL = [
  "✖ Schema validation failed.",
  'Document with ID "j570vh0h" in table "users" does not match the schema: Object contains extra field `anna@example.com`.',
  'Path: .guests["anna@example.com"]',
  'Object: {"anna@example.com": true}',
  "Validator: v.object({email: v.string(), name: v.string()})",
].join("\n");

/** What the CLI prints when a migration logs a document, then writes one that doesn't fit. */
const MIGRATION_FAILURE = [
  "[CONVEX ?(migrations:runAll)] [LOG] 'anna@example.com'",
  '✖ Failed to run function "migrations:runAll":',
  "Error: [Request ID: 809062d7046e945f] Server Error",
  'Uncaught Error: Failed to insert or update a document in table "users" because it does not match the schema: Object contains extra field `anna@example.com` that is not in the validator.',
  "",
  'Object: {email: "anna@example.com"}',
  "Validator: v.object({name: v.string()})",
].join("\n");

const START_PUSH_408 =
  "✖ Error fetching POST https://x.convex.cloud/api/deploy2/start_push 408 Request Timeout";

/** Refuses the first `times` pushes with `output`. */
function refusePushes(convex: FakeConvex, refusal: { output: string; times: number }) {
  let left = refusal.times;
  convex.cli = (call) => {
    if (call.args[0] !== "deploy" || left === 0) {
      return undefined;
    }
    left -= 1;
    return { exitCode: 1, output: refusal.output };
  };
}

const DEPLOYMENT_PATH = /\/deployments\/[\w-]+$/;

/** How often `effect` asks Convex about a deployment by name. */
const countReads = Effect.fnUntraced(function* <E, R>(
  convex: FakeConvex,
  effect: Effect.Effect<unknown, E, R>,
) {
  let reads = 0;
  convex.onAnswer = (answered) => {
    reads += DEPLOYMENT_PATH.test(answered) ? 1 : 0;
  };
  yield* effect;
  return reads;
});

describe("production", () => {
  const stage = "prod";
  const existing = () =>
    ({ [PROD]: deployment("prod", { BY_HAND: "kept" }) }) satisfies FakeDeployments;

  it.live("a first plan has the push and the migrations, and no Convex project or deployment", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        const plan = yield* stack.plan(backend());

        expect(
          Object.entries({ ...plan.resources, ...plan.actions }).map(([id, node]) => [
            id,
            node.action,
          ]),
        ).toStrictEqual([
          ["Backend/Functions", "create"],
          ["Backend/Migrate", "run"],
        ]);
        expect(plan.deletions).toStrictEqual({});
        expect(convex.writes).toStrictEqual([]);
      }),
    ),
  );

  it.live(
    "pushes and migrates the existing deployment, never seeds it, and returns its custom domains",
    () =>
      withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          const urls = yield* stack.deploy(backend());

          expect(urls).toStrictEqual({
            siteUrl: "https://actions.example.com",
            url: "https://socket.example.com",
          });
          // Everything that was written: no create, delete, transfer or import.
          expect(convex.writes).toStrictEqual([
            `POST /deployments/${PROD}/create_deploy_key`,
            `${PROD}: env set API_KEY`,
            `${PROD}: convex deploy --yes`,
            `POST /deployments/${PROD}/delete_deploy_key`,
            `POST /deployments/${PROD}/create_deploy_key`,
            `${PROD}: convex run migrations:runAll {}`,
            `POST /deployments/${PROD}/delete_deploy_key`,
          ]);
          expect(convex.deployments.get(PROD)?.env).toStrictEqual({
            API_KEY: SECRET,
            BY_HAND: "kept",
          });
        }),
      ),
  );

  for (const [name, found, reason] of [
    ["doesn't exist", {}, "was not found"],
    ["is a preview", { [PROD]: deployment("preview") }, "is a preview deployment"],
    ["is a dev deployment", { [PROD]: deployment("dev") }, "is a dev deployment"],
  ] as const) {
    it.live(`fails before any write when the deployment ${name}`, () =>
      withStack({ deployments: found, stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          const defect = yield* stack
            .deploy(backend())
            .pipe(Effect.catchDefect(Effect.fail), Effect.flip);

          expect(String(defect)).toContain(`"${PROD}" ${reason}`);
          expect(convex.writes).toStrictEqual([]);
        }),
      ),
    );
  }

  it.live("refuses to destroy the stage, or to drop the backend from the stack", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        yield* stack.deploy(backend());
        const before = structuredClone(convex.deployments);
        convex.writes.length = 0;

        const refusals = [
          yield* stack.destroy().pipe(Effect.flip),
          yield* stack.deploy(Effect.succeed({})).pipe(Effect.flip),
        ];

        expect(refusals).toStrictEqual([
          expect.any(ProtectedResource),
          expect.any(ProtectedResource),
        ]);
        expect(convex.writes).toStrictEqual([]);
        expect(convex.deployments).toStrictEqual(before);
      }),
    ),
  );

  it.live("refuses to move to another production deployment", () =>
    withStack(
      { deployments: { ...existing(), "other-prod-9": deployment("prod") }, stage },
      ({ convex, stack }) =>
        Effect.gen(function* () {
          yield* stack.deploy(backend());
          convex.writes.length = 0;

          const refusal = yield* stack
            .deploy(backend({ production: "other-prod-9" }))
            .pipe(Effect.flip);

          expect(refusal).toBeInstanceOf(ProtectedResource);
          expect(convex.writes).toStrictEqual([]);
        }),
    ),
  );

  it.live("never wipes it when stored documents don't fit the schema, nor quotes them", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        refusePushes(convex, { output: SCHEMA_REFUSAL, times: 1 });

        const refusal = yield* stack.deploy(backend()).pipe(Effect.flip);

        expect(refusal).toBeInstanceOf(StoredDocumentsMismatchError);
        expect(String(refusal)).toContain('Document with ID "j570vh0h" in table "users"');
        expect(`${String(refusal)}${JSON.stringify(refusal)}`).not.toContain("anna@example.com");
        // The variable is set for the push, then taken back.
        expect(writesTo(convex, PROD)).toStrictEqual([
          `${PROD}: env set API_KEY`,
          `${PROD}: convex deploy --yes`,
          `${PROD}: env remove API_KEY`,
        ]);
      }),
    ),
  );

  it.live("keeps what `migrate` prints about documents out of the logs", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        const printed: Array<unknown> = [];
        yield* Effect.acquireRelease(
          Effect.sync(() => [
            vi.spyOn(process.stderr, "write").mockImplementation((chunk) => {
              printed.push(Buffer.from(chunk).toString());
              return true;
            }),
            vi.spyOn(console, "error").mockImplementation((...args) => {
              printed.push(...args);
            }),
          ]),
          (spies) => Effect.sync(() => spies.forEach((spy) => spy.mockRestore())),
        );
        convex.cli = (call) =>
          call.args[0] === "run" ? { exitCode: 1, output: MIGRATION_FAILURE } : undefined;

        const failure = yield* stack.deploy(backend()).pipe(Effect.flip);

        const logs = printed.join("\n");
        expect(logs).toContain('Failed to run function "migrations:runAll"');
        expect(logs).toContain('in table "users"');
        expect(logs).toContain("[Request ID: 809062d7046e945f]");
        expect(`${logs}${String(failure)}${JSON.stringify(failure)}`).not.toContain(
          "anna@example.com",
        );
      }).pipe(Effect.scoped),
    ),
  );

  it.live("leaves a variable someone else set to another value, and pushes nothing", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        const refusal = yield* stack
          .deploy(backend({ env: { BY_HAND: "overwritten" } }))
          .pipe(Effect.flip);

        expect(refusal).toBeInstanceOf(VariablesOwnedBySomeoneElse);
        expect(String(refusal)).toContain("BY_HAND");
        expect(writesTo(convex, PROD)).toStrictEqual([]);
      }),
    ),
  );

  for (const how of ["flag", "outer adopt(true)"] as const) {
    it.live(`leaves that variable alone with --adopt too, by ${how}`, () =>
      withStack({ adopt: how === "flag", deployments: existing(), stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          const declared = backend({ env: { BY_HAND: "overwritten" } });

          const refusal = yield* stack
            .deploy(how === "flag" ? declared : declared.pipe(adopt(true)))
            .pipe(Effect.flip);

          expect(refusal).toBeInstanceOf(VariablesOwnedBySomeoneElse);
          expect(writesTo(convex, PROD)).toStrictEqual([]);
        }),
      ),
    );
  }

  it.live("never deletes a variable, not even one it set itself", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        yield* stack.deploy(backend({ env: { BY_HAND: "kept", OURS: "kept" } }));
        yield* stack.deploy(backend());

        expect(convex.deployments.get(PROD)?.env).toStrictEqual({
          API_KEY: SECRET,
          BY_HAND: "kept",
          OURS: "kept",
        });
      }),
    ),
  );

  for (const [name, live, wanted] of [
    ["has another value", { SEAL: "live" }, "changed"],
    ["is missing, or hidden by Convex", {}, "changed"],
    ["left `env`", { SEAL: "live" }, undefined],
  ] as const) {
    it.live(`writes nothing when a fixed variable ${name}`, () =>
      withStack({ deployments: { [PROD]: deployment("prod", live) }, stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          // Alchemy alone would replace it: it takes this value for a default.
          convex.defaults.SEAL = "live";

          const defect = yield* stack
            .deploy(backend({ env: wanted ? { SEAL: wanted } : {}, fixedEnv: ["SEAL"] }))
            .pipe(Effect.catchDefect(Effect.fail), Effect.flip);

          expect(defect).toBeInstanceOf(FixedEnvError);
          expect(convex.writes).toStrictEqual([]);
        }),
      ),
    );
  }

  it.live("deploys when a fixed variable has the live value", () =>
    withStack(
      { deployments: { [PROD]: deployment("prod", { API_KEY: SECRET }) }, stage },
      ({ convex, stack }) =>
        Effect.gen(function* () {
          yield* stack.deploy(backend({ fixedEnv: ["API_KEY"] }));

          expect(writesTo(convex, "convex deploy")).toHaveLength(1);
        }),
    ),
  );

  for (const [name, rootDir] of [
    ["is relative", path.relative(process.cwd(), APP_DIR)],
    ["has no `convex/`", import.meta.dirname],
  ] as const) {
    it.live(`writes nothing when \`rootDir\` ${name}`, () =>
      withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          const defect = yield* stack
            .deploy(backend({ rootDir }))
            .pipe(Effect.catchDefect(Effect.fail), Effect.flip);

          expect(defect).toBeInstanceOf(RootDirError);
          expect(convex.writes).toStrictEqual([]);
        }),
      ),
    );
  }

  it.live("doesn't make a second key when Convex fails after making the first", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        convex.statusOf = (call) => (call.name?.startsWith("alchemy-convex-") ? 500 : undefined);

        yield* stack.deploy(backend()).pipe(Effect.flip);

        // One for Alchemy's push, one for `migrate`.
        expect(convex.writes.filter((write) => write.endsWith("/create_deploy_key"))).toHaveLength(
          2,
        );
      }),
    ),
  );
});

describe("preview", () => {
  const stage = "pr-7";
  const PREVIEW = "fresh-1";
  const existing = () => ({ [PROD]: deployment("prod") }) satisfies FakeDeployments;

  it.live("gets its own deployment, seeded after every push, and removed with the stage", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        const urls = yield* stack.deploy(backend());
        yield* stack.deploy(backend());

        expect(urls).toStrictEqual({
          siteUrl: `https://${PREVIEW}.convex.site`,
          url: `https://${PREVIEW}.convex.cloud`,
        });
        expect(convex.deployments.get(PREVIEW)).toMatchObject({
          reference: "preview/pr-7",
          type: "preview",
        });
        const pushAndSeed = [
          `${PREVIEW}: convex deploy --yes`,
          `${PREVIEW}: convex run migrations:runAll {}`,
          `${PREVIEW}: convex run seed:demo {}`,
        ];
        expect(writesTo(convex, PREVIEW)).toStrictEqual([
          `${PREVIEW}: env set API_KEY`,
          ...pushAndSeed,
          ...pushAndSeed,
        ]);

        yield* stack.destroy();

        expect([...convex.deployments.keys()]).toStrictEqual([PROD]);
        expect(convex.writes.filter((write) => write.includes(PROD))).toStrictEqual([]);
      }),
    ),
  );

  it.live("is emptied in place when its documents don't fit the schema, then pushed again", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        refusePushes(convex, { output: SCHEMA_REFUSAL, times: 1 });

        const urls = yield* stack.deploy(backend());

        expect(urls).toMatchObject({ url: `https://${PREVIEW}.convex.cloud` });
        expect(writesTo(convex, PREVIEW)).toStrictEqual([
          `${PREVIEW}: env set API_KEY`,
          `${PREVIEW}: convex deploy --yes`,
          `${PREVIEW}: env remove API_KEY`,
          `${PREVIEW}: convex import --replace-all --yes empty.zip`,
          `${PREVIEW}: env set API_KEY`,
          `${PREVIEW}: convex deploy --yes`,
          `${PREVIEW}: convex run migrations:runAll {}`,
          `${PREVIEW}: convex run seed:demo {}`,
        ]);
      }),
    ),
  );

  for (const [times, succeeds] of [
    [1, true],
    [2, false],
  ] as const) {
    it.live(
      `pushes once more after a start_push 408: ${times} of them ${succeeds ? "succeeds" : "fails"}`,
      () =>
        withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
          Effect.gen(function* () {
            refusePushes(convex, { output: START_PUSH_408, times });

            const result = yield* stack.deploy(backend()).pipe(Effect.result);

            expect(Result.isSuccess(result)).toBe(succeeds);
            expect(writesTo(convex, "convex deploy")).toHaveLength(2);
          }),
        ),
    );
  }

  it.live("keeps documents out of the error when they don't fit after the wipe either", () =>
    withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
      Effect.gen(function* () {
        refusePushes(convex, { output: SCHEMA_REFUSAL, times: 2 });

        const refusal = yield* stack.deploy(backend()).pipe(Effect.flip);

        expect(refusal).toBeInstanceOf(StoredDocumentsMismatchError);
        expect(`${String(refusal)}${JSON.stringify(refusal)}`).not.toContain("anna@example.com");
      }),
    ),
  );

  describe("promoted to production", () => {
    const promote = (convex: FakeConvex) => {
      const live = convex.deployments.get(PREVIEW);
      if (live) {
        live.type = "prod";
      }
      convex.writes.length = 0;
    };

    for (const [name, act] of [
      ["by a plan", ({ stack }) => stack.plan(backend())],
      ["by a plan without state", ({ stackWithoutState }) => stackWithoutState.plan(backend())],
      ["by the next commit", ({ stack }) => stack.deploy(backend())],
      [
        "by --force, with a schema its documents don't fit",
        ({ convex, stack }) => {
          refusePushes(convex, { output: SCHEMA_REFUSAL, times: 1 });
          return stack.deploy(backend(), { force: true });
        },
      ],
      ["once the state is lost", ({ stackWithoutState }) => stackWithoutState.deploy(backend())],
      ["when the pull request is closed", ({ stack }) => stack.destroy()],
    ] satisfies ReadonlyArray<
      readonly [string, (context: StackContext) => Effect.Effect<unknown, unknown>]
    >) {
      it.live(`is left alone ${name}`, () =>
        withStack({ deployments: existing(), stage }, (context) =>
          Effect.gen(function* () {
            const { convex, stack } = context;
            yield* stack.deploy(backend());
            promote(convex);
            const before = structuredClone(convex.deployments);

            const refusal = yield* act(context).pipe(Effect.flip);

            // A destroy wraps it.
            expect(String(refusal)).toContain("not a preview. Stopped here.");
            expect(convex.writes).toStrictEqual([]);
            expect(convex.deployments).toStrictEqual(before);
          }),
        ),
      );
    }

    for (const force of [false, true]) {
      it.live(`is left alone when that happens right after the plan (force: ${force})`, () =>
        withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
          Effect.gen(function* () {
            yield* stack.deploy(backend());
            let left = yield* countReads(convex, stack.plan(backend(), { force }));
            convex.onAnswer = (answered) => {
              if (DEPLOYMENT_PATH.test(answered) && --left === 0) {
                promote(convex);
              }
            };

            const refusal = yield* stack.deploy(backend(), { force }).pipe(Effect.flip);

            expect(refusal).toBeInstanceOf(NotAPreviewError);
            expect(convex.writes).toStrictEqual([]);
          }),
        ),
      );
    }

    it.live("is not deleted by a stack that holds nothing but the deployment", () =>
      withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
        Effect.gen(function* () {
          yield* stack.deploy(
            Deployment("Deployment", { project: { projectId: PROJECT_ID }, type: "preview" }),
          );
          promote(convex);

          const refusal = yield* stack.destroy().pipe(Effect.flip);

          // A destroy wraps it.
          expect(String(refusal)).toContain("not a preview. Stopped here.");
          expect(convex.writes).toStrictEqual([]);
        }),
      ),
    );

    for (const [name, during, output] of [
      ["migrated", "deploy", undefined],
      ["seeded", "run", undefined],
      ["wiped", "deploy", SCHEMA_REFUSAL],
    ] as const) {
      it.live(`is not ${name} when that happens just before`, () =>
        withStack({ deployments: existing(), stage }, ({ convex, stack }) =>
          Effect.gen(function* () {
            convex.cli = (call) => {
              if (call.args[0] === during) {
                promote(convex);
              }
              return output && call.args[0] === "deploy" ? { exitCode: 1, output } : undefined;
            };

            const refusal = yield* stack.deploy(backend()).pipe(Effect.flip);

            expect(refusal).toBeInstanceOf(NotAPreviewError);
            expect(convex.writes.filter((write) => write.includes("convex "))).toStrictEqual([]);
          }),
        ),
      );
    }
  });
});
