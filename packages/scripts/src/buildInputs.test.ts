import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { buildInputsHash } from "./buildInputs.ts";
import { edit, fakeGit, FILES, type Files } from "./test/fakeRepository.ts";

const PROJECT = "projects/sous-vide-guide";
const APP = `${PROJECT}/web`;

const hash = (files: Files, projectDir = PROJECT) =>
  buildInputsHash({ projectDir, sha: "head" }).pipe(Effect.provide(fakeGit({ head: files })));

describe("buildInputsHash", () => {
  it.effect.each([
    ["the app's docs", [`${APP}/README.md`, "docs", "more docs"]],
    ["the app's tests", [`${APP}/src/page.test.ts`, "test", "other test"]],
    ["another app", ["projects/other/web/src/index.ts", "other", "changed"]],
    ["another app's dependency", ["pnpm-lock.yaml", "1.0.0", "1.0.1"]],
    ["the app's test runner", ["pnpm-lock.yaml", "5.0.0", "5.1.0"]],
    ["a peer that only has types", ["pnpm-lock.yaml", "26.0.0", "26.1.0"]],
    ["pnpm itself", ["pnpm-lock.yaml", "12.0.0", "12.1.0"]],
    ["the root scripts", ["package.json", "{}", `{ "x": "y" }`]],
  ] as const)("stays the same when only %s changed", ([, change]) =>
    Effect.gen(function* () {
      expect(yield* hash(edit(change))).toBe(yield* hash(FILES));
    }),
  );

  it.effect.each([
    ["the app's source", [`${APP}/src/page.ts`, "page", "new page"]],
    ["a workspace package it uses", ["packages/ui/src/button.ts", "button", "new button"]],
    ["a dependency of that package", ["pnpm-lock.yaml", "19.0.0", "19.0.1"]],
    ["the stack", [`${PROJECT}/alchemy.run.ts`, "stack", "new stack"]],
    ["what deploys it", ["pnpm-lock.yaml", "7.0.0", "7.0.1"]],
    ["its build tool", ["pnpm-lock.yaml", "8.0.0", "8.0.1"]],
    ["what its build tool depends on", ["pnpm-lock.yaml", "0.28.0", "0.28.1"]],
    ["an aliased dependency", ["pnpm-lock.yaml", "real-name@2.0.0", "real-name@2.0.1"]],
    ["the Node version", [".nvmrc", "24", "26"]],
  ] as const)("changes with %s", ([, change]) =>
    Effect.gen(function* () {
      expect(yield* hash(edit(change))).not.toBe(yield* hash(FILES));
    }),
  );

  it.effect("fails, and so deploys, when the lockfile misses a package", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        hash(edit(["pnpm-lock.yaml", "esbuild@0.28.0: {}", "other@1.0.0: {}"])),
      );
      expect(error.message).toContain("esbuild@0.28.0 is not in the lockfile");
    }),
  );
});
