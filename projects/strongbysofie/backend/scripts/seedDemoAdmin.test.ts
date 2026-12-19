// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "@effect/vitest";
import { fakeConvexCli } from "@workspace/convex-cli/testing";
import { Effect, FileSystem } from "effect";
import { TestConsole } from "effect/testing";
import { localDemoPassword, seedDemoAdmin, webLocalEnvFile } from "./seedDemoAdmin";

const webEnvExample = path.resolve(webLocalEnvFile, "../.env.example");
const EXAMPLE = "VITE_CONVEX_URL=http://127.0.0.1:3230\nVITE_HAS_DEMO_LOGIN=true\n";

/** A file system holding `files` (by path), which `copyFile` and `writeFileString` change. */
function memoryFileSystem(files: Map<string, string>) {
  const read = (file: string) => {
    const contents = files.get(file);
    return contents === undefined
      ? Effect.die(`unexpected read of ${file}`)
      : Effect.succeed(contents);
  };
  return FileSystem.layerNoop({
    copyFile: (from, to) => read(from).pipe(Effect.map((contents) => void files.set(to, contents))),
    exists: (file) => Effect.succeed(files.has(file)),
    readFileString: read,
    writeFileString: (file, data) => Effect.sync(() => void files.set(file, data)),
  });
}

describe("localDemoPassword", () => {
  it.effect("no web .env.local yet: copies the example and adds a new random password", () =>
    Effect.gen(function* () {
      const files = new Map([[webEnvExample, EXAMPLE]]);

      const password = yield* localDemoPassword.pipe(Effect.provide(memoryFileSystem(files)));

      expect(password).toMatch(/^[\w-]{24}$/);
      expect(files.get(webLocalEnvFile)).toBe(`${EXAMPLE}VITE_DEMO_PASSWORD=${password}\n`);
      expect(yield* TestConsole.logLines).toStrictEqual([
        `Added a new demo admin password to ${webLocalEnvFile}`,
      ]);
    }),
  );

  it.effect("a .env.local without one gets one added at its end, the rest kept", () =>
    Effect.gen(function* () {
      const files = new Map([[webLocalEnvFile, "VITE_SITE_URL=http://localhost:3004"]]);

      const password = yield* localDemoPassword.pipe(Effect.provide(memoryFileSystem(files)));

      expect(files.get(webLocalEnvFile)).toBe(
        `VITE_SITE_URL=http://localhost:3004\nVITE_DEMO_PASSWORD=${password}\n`,
      );
    }),
  );

  it.effect("keeps the password .env.local has, so re-seeding doesn't change it", () =>
    Effect.gen(function* () {
      const contents = `${EXAMPLE}VITE_DEMO_PASSWORD=kept-password-123\n`;
      const files = new Map([[webLocalEnvFile, contents]]);

      const password = yield* localDemoPassword.pipe(Effect.provide(memoryFileSystem(files)));

      expect(password).toBe("kept-password-123");
      expect(files.get(webLocalEnvFile)).toBe(contents);
    }),
  );
});

describe("seedDemoAdmin", () => {
  it.effect("runs the seed with the password and says what it did", () =>
    Effect.gen(function* () {
      const convex = fakeConvexCli(() =>
        Effect.succeed(JSON.stringify({ created: false, email: "test@example.com" })),
      );

      yield* seedDemoAdmin("kept-password-123").pipe(Effect.provide(convex.layer));

      expect(convex.calls.map((call) => call.args)).toStrictEqual([
        ["run", "seed:seedDemoAdmin", JSON.stringify({ password: "kept-password-123" })],
      ]);
      expect(yield* TestConsole.logLines).toStrictEqual([
        "Demo admin test@example.com already exists — made sure it is an admin with the demo password",
      ]);
    }),
  );
});
