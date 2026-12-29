import { createHash } from "node:crypto";
import { Effect, Layer } from "effect";
import { Git, GitError } from "../vercelIgnore.ts";

/** Repo-relative path to text. */
export type Files = Readonly<Record<string, string>>;

/** A small monorepo: a project whose app uses one workspace package, beside other projects. */
export const FILES = {
  ".nvmrc": "24",
  "package.json": `{ "name": "root", "scripts": {} }`,
  "packages/ui/package.json": `{ "name": "@workspace/ui", "dependencies": { "react": "catalog:" } }`,
  "packages/ui/src/button.ts": "button",
  "pnpm-lock.yaml": `---
lockfileVersion: '9.0'
importers:
  .:
    packageManagerDependencies:
      pnpm:
        specifier: 12.0.0
        version: 12.0.0
---
lockfileVersion: '9.0'
importers:
  packages/ui:
    dependencies:
      react:
        specifier: 'catalog:'
        version: 19.0.0
    devDependencies:
      storybook:
        specifier: 'catalog:'
        version: 1.0.0
  projects/marvetta: {}
  projects/other/web:
    dependencies:
      convex:
        specifier: 'catalog:'
        version: 1.0.0
  projects/sous-vide-guide:
    devDependencies:
      '@sous-vide-guide/web':
        specifier: workspace:*
        version: link:web
      alchemy:
        specifier: 'catalog:'
        version: 7.0.0
  projects/sous-vide-guide/web:
    dependencies:
      '@workspace/ui':
        specifier: workspace:*
        version: link:../../../packages/ui
      polyfill:
        specifier: npm:real-name@^2.0.0
        version: real-name@2.0.0
    devDependencies:
      vite:
        specifier: 'catalog:'
        version: 8.0.0(@types/node@26.0.0)
      vitest:
        specifier: 'catalog:'
        version: 5.0.0
snapshots:
  alchemy@7.0.0: {}
  convex@1.0.0: {}
  esbuild@0.28.0: {}
  react@19.0.0: {}
  real-name@2.0.0: {}
  storybook@1.0.0: {}
  vite@8.0.0(@types/node@26.0.0):
    dependencies:
      esbuild: 0.28.0
      '@types/node': 26.0.0
  vitest@5.0.0: {}
`,
  "pnpm-workspace.yaml":
    "packages:\n  - projects/*\n  - projects/*/*\n  - packages/*\n\ncatalog:\n  react: ^19.0.0\n",
  "projects/marvetta/alchemy.run.ts": "stack",
  "projects/marvetta/package.json": `{ "name": "@marvetta/stack" }`,
  "projects/other/web/package.json": `{ "name": "@other/web", "dependencies": { "convex": "catalog:" } }`,
  "projects/other/web/src/index.ts": "other",
  "projects/sous-vide-guide/alchemy.run.ts": "stack",
  "projects/sous-vide-guide/package.json": `{ "name": "@sous-vide-guide/stack", "devDependencies": { "@sous-vide-guide/web": "workspace:*" } }`,
  "projects/sous-vide-guide/web/package.json": `{ "name": "@sous-vide-guide/web", "dependencies": { "@workspace/ui": "workspace:*" } }`,
  "projects/sous-vide-guide/web/README.md": "docs",
  "projects/sous-vide-guide/web/src/page.test.ts": "test",
  "projects/sous-vide-guide/web/src/page.ts": "page",
  "README.md": "root docs",
} satisfies Files;

/** {@link FILES} with some text replaced: `[path, from, to]`. */
export function edit(...edits: ReadonlyArray<readonly [path: string, from: string, to: string]>) {
  const files = new Map(Object.entries(FILES));
  for (const [path, from, to] of edits) {
    const text = files.get(path) ?? "";
    if (!text.includes(from)) {
      throw new Error(`${path} has no "${from}"`);
    }
    files.set(path, text.replaceAll(from, to));
  }
  return Object.fromEntries(files);
}

/** The git commands the scripts run, over commits given as files. `main` is where branches fork. */
export function fakeGit(commits: Readonly<Record<string, Files>>) {
  const run = Effect.fnUntraced(function* (args: ReadonlyArray<string>) {
    const missing = new GitError({ args, reason: "exit code 128" });
    if (args[0] === "merge-base") {
      return commits[args[1] ?? ""] === undefined ? yield* missing : "main";
    }
    if (args[0] === "ls-tree") {
      return Object.entries(commits[args.at(-1) ?? ""] ?? {})
        .map(([path, text]) => {
          const blob = createHash("sha1").update(text).digest("hex");
          return `100644 blob ${blob}\t${path}`;
        })
        .join("\0");
    }
    // `show <sha>:<path>` and `cat-file -e <sha>:<path>`.
    const [sha = "", path = ""] = (args.at(-1) ?? "").split(":");
    const text = commits[sha]?.[path];
    return text === undefined ? yield* missing : text;
  });
  return Layer.succeed(Git, Git.of({ run }));
}
