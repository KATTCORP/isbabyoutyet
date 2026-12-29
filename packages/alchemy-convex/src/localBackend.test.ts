/**
 * The real provider, CLI and backend against each other: a push that Convex
 * refuses over stored documents, and what empties a preview. Nothing leaves
 * the machine. By hand, with a binary the Convex CLI downloaded before:
 *
 *   CONVEX_LOCAL_BACKEND=~/.cache/convex/binaries/<version>/convex-local-backend \
 *     pnpm vitest run --testTimeout 60000 src/localBackend.test.ts
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { Functions } from "@alchemy.run/convex";
import { scratchStack, toEffect } from "@alchemy.run/test/Core";
import type { MakeOptions } from "@alchemy.run/test/Core";
import { NodeStdio } from "@effect/platform-node";
import { ConvexCli, runFunction } from "@workspace/convex-cli";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer, Redacted, Schedule, Schema } from "effect";
import { HttpClient } from "effect/http";
import { emptyDeployment, StoredDocumentsMismatchError } from "./functionsProvider";
import { providers } from "./providers";

const binary = process.env.CONVEX_LOCAL_BACKEND;
const INSTANCE = [
  "--instance-name",
  "alchemy-convex-test",
  "--instance-secret",
  // Any 32 bytes, for a backend that lives as long as this test.
  "4361726c4d6172784361726c4d6172784361726c4d6172784361726c4d617278",
];

const freePort = Effect.callback<number>((resume) => {
  const server = createServer().listen(0, "127.0.0.1", () => {
    const { port } = Schema.decodeUnknownSync(Schema.Struct({ port: Schema.Number }))(
      server.address(),
    );
    server.close(() => resume(Effect.succeed(port)));
  });
});

const tempDir = Effect.acquireRelease(
  Effect.sync(() => mkdtempSync(path.join(tmpdir(), "alchemy-convex-test-"))),
  (dir) => Effect.sync(() => rmSync(dir, { force: true, recursive: true })),
);

/** A backend with an empty database, gone with the scope. */
const localBackend = Effect.fn("localBackend")(function* (command: string) {
  const dir = yield* tempDir;
  const port = yield* freePort;
  const sitePort = yield* freePort;
  yield* Effect.acquireRelease(
    Effect.sync(() =>
      spawn(
        command,
        [
          "--interface",
          "127.0.0.1",
          "--port",
          String(port),
          "--site-proxy-port",
          String(sitePort),
          "--disable-beacon",
          ...INSTANCE,
          "--local-storage",
          path.join(dir, "storage"),
          path.join(dir, "db.sqlite3"),
        ],
        { stdio: "ignore" },
      ),
    ),
    (child) =>
      Effect.callback<void>((resume) => {
        child.once("exit", () => resume(Effect.void));
        child.kill();
      }),
  );
  const url = `http://127.0.0.1:${port}`;
  yield* HttpClient.get(`${url}/version`).pipe(
    Effect.retry({ schedule: Schedule.spaced("100 millis"), times: 100 }),
  );
  const adminKey = execFileSync(command, ["keygen", "admin-key", ...INSTANCE], {
    encoding: "utf8",
  }).trim();
  return { adminKey: Redacted.make(adminKey), url };
});

const schema = (table: string, text: "number" | "string") => `
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({ ${table}: defineTable({ text: v.${text}() }) });
`;

/** An app with one table, and a component with another. */
const APP = {
  "convex/component/convex.config.ts": `
import { defineComponent } from "convex/server";
export default defineComponent("component");
`,
  "convex/component/inner.ts": `
import { mutationGeneric, queryGeneric } from "convex/server";
export const add = mutationGeneric({ args: {}, handler: async (ctx) => {
  await ctx.db.insert("inner", { text: "anna@example.com" });
} });
export const count = queryGeneric({ args: {}, handler: async (ctx) =>
  (await ctx.db.query("inner").collect()).length });
`,
  "convex/component/schema.ts": schema("inner", "string"),
  "convex/convex.config.ts": `
import { defineApp } from "convex/server";
import component from "./component/convex.config";
const app = defineApp();
app.use(component);
export default app;
`,
  "convex/notes.ts": `
import { componentsGeneric, internalMutationGeneric, internalQueryGeneric } from "convex/server";
const { component } = componentsGeneric();
const counts = async (ctx) => ({
  app: (await ctx.db.query("notes").collect()).length,
  component: await ctx.runQuery(component.inner.count, {}),
});
export const add = internalMutationGeneric({ args: {}, handler: async (ctx) => {
  await ctx.db.insert("notes", { text: "anna@example.com" });
  await ctx.runMutation(component.inner.add, {});
  return await counts(ctx);
} });
export const count = internalQueryGeneric({ args: {}, handler: counts });
`,
  "convex/schema.ts": schema("notes", "string"),
  "convex/tsconfig.json": `{ "compilerOptions": { "strict": false, "skipLibCheck": true } }`,
  "package.json": `{ "name": "alchemy-convex-test-app", "dependencies": { "convex": "*" } }`,
  // pnpm would install into the linked package's own `node_modules` otherwise.
  "pnpm-workspace.yaml": "verifyDepsBeforeRun: false\n",
} satisfies Record<string, string>;

const Counts = Schema.Struct({ app: Schema.Number, component: Schema.Number });
const run = (functionName: string) => runFunction({ args: {}, functionName, returns: Counts });

const test: MakeOptions = { providers: providers(), stage: "test" };
const stack = scratchStack(test, "local-backend");

describe.skipIf(binary === undefined)("a local Convex backend", () => {
  it.live(
    "refuses documents that don't fit without quoting them, and pushes once they are gone",
    () =>
      toEffect(
        Effect.gen(function* () {
          const backend = yield* localBackend(binary ?? "");
          const rootDir = yield* tempDir;
          mkdirSync(path.join(rootDir, "convex/component"), { recursive: true });
          for (const [file, source] of Object.entries(APP)) {
            writeFileSync(path.join(rootDir, file), source);
          }
          const convex = realpathSync(path.resolve(import.meta.dirname, "../node_modules/convex"));
          mkdirSync(path.join(rootDir, "node_modules/.bin"), { recursive: true });
          symlinkSync(convex, path.join(rootDir, "node_modules/convex"));
          symlinkSync(
            path.join(convex, "bin/main.js"),
            path.join(rootDir, "node_modules/.bin/convex"),
          );
          const envFile = path.join(rootDir, "backend.env");
          writeFileSync(
            envFile,
            `CONVEX_SELF_HOSTED_URL=${backend.url}\nCONVEX_SELF_HOSTED_ADMIN_KEY=${Redacted.value(backend.adminKey)}\n`,
          );
          const push = stack.deploy(
            Functions("Functions", { backend, env: { MODE: "kept" }, memo: false, rootDir }),
          );

          yield* Effect.gen(function* () {
            yield* push;
            expect(yield* run("notes:add")).toStrictEqual({ app: 1, component: 1 });

            writeFileSync(path.join(rootDir, "convex/schema.ts"), schema("notes", "number"));
            const refusal = yield* push.pipe(Effect.flip);
            expect(refusal).toBeInstanceOf(StoredDocumentsMismatchError);
            expect(String(refusal)).toMatch(/Document with ID "\w+" in table "notes"/);
            expect(JSON.stringify(refusal)).not.toContain("anna@example.com");
            expect(yield* run("notes:count")).toStrictEqual({ app: 1, component: 1 });

            yield* emptyDeployment;
            expect(yield* run("notes:count")).toStrictEqual({ app: 0, component: 0 });
            yield* push;
            const mode = yield* ConvexCli.use((cli) => cli.run(["env", "get", "MODE"]));
            expect(mode.trim()).toBe("kept");
            yield* stack.destroy();
          }).pipe(
            Effect.provide(
              ConvexCli.layer({ cwd: rootDir, envFile }).pipe(Layer.provide(NodeStdio.layer)),
            ),
          );
        }).pipe(Effect.scoped),
        { ...test, state: stack.state },
      ),
  );
});
