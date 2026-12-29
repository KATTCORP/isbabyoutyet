/**
 * One hash for everything a workspace is built from, as it is in a commit.
 * Two commits with the same hash build the same thing, whatever else changed
 * between them, so a deploy of the second can be skipped.
 *
 * Node runs this file with type stripping (no build step), so relative imports
 * keep their `.ts` extension and the syntax must stay erasable.
 */
import { createHash } from "node:crypto";
import { matchesGlob } from "node:path";
import { Effect, Option, Schema } from "effect";
import { parseAllDocuments } from "yaml";
import {
  dependencyClosure,
  Git,
  matchesAny,
  NON_BUILD_FILES,
  parseWorkspaceGlobs,
  parseWorkspacePackage,
} from "./vercelIgnore.ts";

/**
 * Root files every build reads. The root manifests and the lockfile are not
 * among them: they change with every other project, and what they decide for
 * this one is in {@link resolvedDependencies}.
 */
const ROOT_FILES = [".npmrc", ".nvmrc", "patches/**"];

/** Development tools that take no part in a build, with all they depend on. */
const NON_BUILD_DEPENDENCIES =
  /^(?:@testing-library\/|@types\/|@vitest\/|jsdom$|oxfmt$|oxlint|typescript$|vitest$)/;

/** @internal Exported for tests. */
export class BuildInputsError extends Schema.TaggedError<BuildInputsError>()("BuildInputsError", {
  reason: Schema.String,
}) {
  override get message() {
    return `cannot tell the build inputs: ${this.reason}`;
  }
}

const Versions = Schema.optional(Schema.Record(Schema.String, Schema.String));
const ImporterVersions = Schema.optional(
  Schema.Record(Schema.String, Schema.Struct({ version: Schema.String })),
);
const Lockfile = Schema.Struct({
  importers: Schema.Record(
    Schema.String,
    Schema.Struct({
      dependencies: ImporterVersions,
      devDependencies: ImporterVersions,
      optionalDependencies: ImporterVersions,
    }),
  ),
  snapshots: Schema.Record(
    Schema.String,
    Schema.Struct({ dependencies: Versions, optionalDependencies: Versions }),
  ),
});
const decodeLockfile = Schema.decodeUnknownEffect(Lockfile);

/**
 * `name@version` of every third-party package the project resolves to,
 * directly or not, from `pnpm-lock.yaml`. Only `devDependencies` of the
 * project and of workspaces inside it count (Vite and its plugins), not those
 * of the others it uses. Fails on anything it does not know, so the caller
 * deploys.
 *
 * @internal Exported for tests.
 */
export const resolvedDependencies = Effect.fn("resolvedDependencies")(function* (opts: {
  lockfile: string;
  projectDir: string;
  workspaceDirs: ReadonlyArray<string>;
}) {
  // pnpm keeps its own version in a first document.
  const document = parseAllDocuments(opts.lockfile).at(-1)?.toJS();
  const lockfile = yield* decodeLockfile(document).pipe(
    Effect.mapError((error) => new BuildInputsError({ reason: error.message })),
  );
  const seen = new Set<string>();
  const queue: Array<readonly [name: string, version: string]> = [];
  for (const dir of [opts.projectDir, ...opts.workspaceDirs]) {
    const importer = lockfile.importers[dir];
    if (importer === undefined) {
      return yield* new BuildInputsError({ reason: `${dir} is not in the lockfile` });
    }
    const direct = {
      ...importer.dependencies,
      ...importer.optionalDependencies,
      ...(`${dir}/`.startsWith(`${opts.projectDir}/`) ? importer.devDependencies : undefined),
    } satisfies typeof importer.dependencies;
    for (const [name, dependency] of Object.entries(direct)) {
      queue.push([name, dependency.version]);
    }
  }
  for (const [name, version] of queue) {
    if (version.startsWith("link:") || NON_BUILD_DEPENDENCIES.test(name)) {
      continue;
    }
    // An aliased dependency's version is the whole `name@version` it stands for.
    const key = Object.hasOwn(lockfile.snapshots, version) ? version : `${name}@${version}`;
    if (seen.has(key)) {
      continue;
    }
    const snapshot = lockfile.snapshots[key];
    if (snapshot === undefined) {
      return yield* new BuildInputsError({ reason: `${key} is not in the lockfile` });
    }
    seen.add(key);
    queue.push(...Object.entries({ ...snapshot.dependencies, ...snapshot.optionalDependencies }));
  }
  // The part in parentheses names the peers it resolved with: they are listed themselves.
  return [...new Set([...seen].map((key) => key.replace(/\(.*$/u, "")))].toSorted();
});

/** Reads the inputs of `projectDir` in commit `sha` from git, without checking it out. */
export const buildInputsHash = Effect.fn("buildInputsHash")(function* (opts: {
  projectDir: string;
  sha: string;
}) {
  const git = yield* Git;
  const show = (path: string) => git.run(["show", `${opts.sha}:${path}`]);
  const listing = yield* git.run(["ls-tree", "-r", "-z", opts.sha]);
  // Each entry is `<mode> <type> <blob hash>\t<path>`.
  const entries = listing.split("\0").filter((entry) => entry !== "");
  const paths = entries.map((entry) => entry.slice(entry.indexOf("\t") + 1));
  const globs = parseWorkspaceGlobs(yield* show("pnpm-workspace.yaml"));
  const packages = yield* Effect.forEach(
    paths.filter((path) => globs.some((glob) => matchesGlob(path, `${glob}/package.json`))),
    (path) =>
      show(path).pipe(
        Effect.flatMap((manifest) =>
          parseWorkspacePackage({ dir: path.replace(/\/package\.json$/u, ""), manifest }),
        ),
      ),
    { concurrency: 8 },
  );
  const all = packages.flatMap(Option.toArray);
  const root = all.find((pkg) => pkg.dir === opts.projectDir);
  if (root === undefined) {
    return yield* new BuildInputsError({ reason: `${opts.projectDir} is not a workspace` });
  }
  const dirs = dependencyClosure({ packages: all, root }).map((pkg) => pkg.dir);
  const files = entries.filter((_, index) => {
    const path = paths[index] ?? "";
    return (
      matchesAny(path, ROOT_FILES) ||
      (dirs.some((dir) => path.startsWith(`${dir}/`)) && !matchesAny(path, NON_BUILD_FILES))
    );
  });
  const dependencies = yield* resolvedDependencies({
    lockfile: yield* show("pnpm-lock.yaml"),
    projectDir: opts.projectDir,
    workspaceDirs: dirs.filter((dir) => dir !== opts.projectDir),
  });
  return createHash("sha256")
    .update([...files, ...dependencies].join("\n"))
    .digest("hex");
});
