/**
 * Decides what `.github/workflows/cloudflare.yml` deploys, and writes its
 * comment.
 *
 * What is deployed is recorded as GitHub Deployments: one per deploy, in the
 * environment `Cloudflare production – <project>` or `Cloudflare preview –
 * <project>` (with the task `pr-<number>`), with the hash of what it was built
 * from ({@link buildInputsHash}) as its payload. The workflow makes one before a
 * deploy and marks it `success` after, so a deploy that failed or was cut
 * short never counts.
 */
import { Cause, Config, Console, Effect, Layer, Record, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { buildInputsHash } from "./buildInputs.ts";
import {
  CLOUDFLARE_PROJECTS,
  type CloudflareProject,
  workersDevUrl,
} from "./cloudflareProjects.ts";
import { Git } from "./vercelIgnore.ts";

/** @internal Exported for tests. */
export type Action = "deploy" | "keep" | "remove";

/** The newest deploy of one project to one place, as recorded. */
const Recorded = Schema.Struct({
  id: Schema.NullOr(Schema.Number),
  inputs: Schema.NullOr(Schema.String),
  logUrl: Schema.String,
  sha: Schema.String,
  /** GitHub's state of it; `none` without a record, `unknown` when it can't be read. */
  state: Schema.String,
});
type Recorded = typeof Recorded.Type;

const NOTHING_RECORDED: Recorded = { id: null, inputs: null, logUrl: "", sha: "", state: "none" };

/**
 * What to do with one project. A hash is `null` when it can't be told: it
 * then equals nothing, so in doubt the project is deployed.
 *
 * @internal Exported for tests.
 */
export function decide(opts: {
  /** What `main` was built from where the pull request left it; `null` for production. */
  base: string | null;
  inputs: string | null;
  recorded: Pick<Recorded, "inputs" | "state">;
}): Action {
  const { inputs, recorded } = opts;
  if (inputs !== null && inputs === opts.base) {
    // It would look like production: no preview needed, and an old one is out of date.
    return /^(?:none|inactive)$/.test(recorded.state) ? "keep" : "remove";
  }
  return inputs !== null && recorded.state === "success" && recorded.inputs === inputs
    ? "keep"
    : "deploy";
}

function place(project: CloudflareProject, pr: number | null) {
  return pr === null
    ? { environment: `Cloudflare production – ${project}`, stage: "prod", task: "deploy" }
    : {
        environment: `Cloudflare preview – ${project}`,
        stage: `pr-${pr}`,
        task: `pr-${pr}`,
      };
}

const Deployments = Schema.Array(
  Schema.Struct({
    id: Schema.Number,
    payload: Schema.Struct({ inputs: Schema.NullOr(Schema.String) }),
    sha: Schema.String,
  }),
);
const Statuses = Schema.Array(Schema.Struct({ log_url: Schema.String, state: Schema.String }));
const Comments = Schema.Array(
  Schema.Struct({
    body: Schema.String,
    id: Schema.Number,
    user: Schema.Struct({ login: Schema.String }),
  }),
);

/** The newest deploy recorded for a place. `client` talks to the repository's API. */
const readRecorded = Effect.fn("readRecorded")(function* (opts: {
  pr: number | null;
  project: CloudflareProject;
}) {
  const client = yield* HttpClient.HttpClient;
  const { environment, task } = place(opts.project, opts.pr);
  const [deployment] = yield* client
    .get("/deployments", { urlParams: { environment, per_page: 1, task } })
    .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Deployments)));
  if (deployment === undefined) {
    return NOTHING_RECORDED;
  }
  const [status] = yield* client
    .get(`/deployments/${deployment.id}/statuses`, { urlParams: { per_page: 1 } })
    .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Statuses)));
  return {
    id: deployment.id,
    inputs: deployment.payload.inputs,
    logUrl: status?.log_url ?? "",
    sha: deployment.sha,
    state: status?.state ?? "pending",
  } satisfies Recorded;
});

/** `null` when it can't be told, with the reason in the log. */
const hashOrNull = Effect.fn("hashOrNull")(function* (opts: { projectDir: string; sha: string }) {
  return yield* buildInputsHash(opts).pipe(
    Effect.catch((error) =>
      Console.error(`${opts.projectDir} at ${opts.sha}: ${error.message}`).pipe(Effect.as(null)),
    ),
  );
});

/**
 * One job of the workflow's matrix.
 *
 * @internal Exported for tests.
 */
export type Job = ReturnType<typeof place> & {
  /** The newest record, to mark when its preview is removed. */
  deployment: number | null;
  dir: string;
  inputs: string | null;
  project: CloudflareProject;
  /** What the names of its GitHub secrets start with. Production's are never a preview's. */
  secretsPrefix: string;
  /** The repository variable that may hold its Sentry DSN. */
  sentryDsnVariable: string;
  sha: string;
  url: string;
};

/** What {@link decide} compares when there is nothing to deploy: the same as `main`. */
const NOTHING_TO_DEPLOY = { base: "nothing", inputs: "nothing" } satisfies Hashes;
type Hashes = Pick<Parameters<typeof decide>[0], "base" | "inputs">;

const readHashes = Effect.fn("readHashes")(function* (opts: {
  dir: string;
  /** Where the pull request left `main`; `null` for production. */
  fork: string | null;
  sha: string;
}) {
  const git = yield* Git;
  const deployable = yield* Effect.isSuccess(
    git.run(["cat-file", "-e", `${opts.sha}:${opts.dir}/alchemy.run.ts`]),
  );
  if (!deployable) {
    // A branch from before the project was here.
    return NOTHING_TO_DEPLOY;
  }
  const inputs = yield* hashOrNull({ projectDir: opts.dir, sha: opts.sha });
  const base =
    opts.fork === null ? null : yield* hashOrNull({ projectDir: opts.dir, sha: opts.fork });
  return { base, inputs } satisfies Hashes;
});

/** Every project's {@link decide}, as jobs. */
const plan = Effect.fn("plan")(function* (opts: {
  /** The pull request is closed: remove whatever it has. */
  closed: boolean;
  /** Deploy even when nothing changed (a run started by hand). */
  force: boolean;
  pr: number | null;
  sha: string;
}) {
  const git = yield* Git;
  const jobs: Record<Exclude<Action, "keep">, Array<Job>> = { deploy: [], remove: [] };
  // A closed pull request is never read from git: once merged, its branch, and
  // with it the commit, may be gone.
  const fork =
    opts.closed || opts.pr === null
      ? null
      : yield* git.run(["merge-base", opts.sha, "origin/main"]);
  for (const [project, dir] of Record.toEntries(CLOUDFLARE_PROJECTS)) {
    const recorded = yield* readRecorded({ pr: opts.pr, project }).pipe(
      Effect.catch((error) =>
        Console.error(`${project}: can't read its record: ${error.message}`).pipe(
          Effect.as({ ...NOTHING_RECORDED, state: "unknown" }),
        ),
      ),
    );
    const { base, inputs } = opts.closed
      ? NOTHING_TO_DEPLOY
      : yield* readHashes({ dir, fork, sha: opts.sha });
    const action = opts.force ? "deploy" : decide({ base, inputs, recorded });
    yield* Console.error(
      `${project}: ${action} (inputs ${inputs?.slice(0, 12)}, main ${base?.slice(0, 12)}, last deploy ${recorded.state} ${recorded.inputs?.slice(0, 12)})`,
    );
    if (action !== "keep") {
      const name = project.toUpperCase().replaceAll("-", "_");
      jobs[action].push({
        ...place(project, opts.pr),
        deployment: recorded.id,
        dir,
        inputs,
        project,
        secretsPrefix: `${name}_${opts.pr === null ? "PRODUCTION" : "PREVIEW"}`,
        sentryDsnVariable: `${name}_SENTRY_DSN`,
        sha: opts.sha,
        url: workersDevUrl(project, opts.pr),
      });
    }
  }
  return jobs;
});

const COMMENT_MARKER = "<!-- cloudflare-previews -->";

/** Writes, updates or deletes the pull request's one comment, from what is recorded. */
const comment = Effect.fn("comment")(function* (opts: { pr: number }) {
  const client = yield* HttpClient.HttpClient;
  const rows: Array<string> = [];
  for (const project of Record.keys(CLOUDFLARE_PROJECTS)) {
    const recorded = yield* readRecorded({ pr: opts.pr, project });
    const commit = `\`${recorded.sha.slice(0, 7)}\``;
    if (recorded.state === "success") {
      rows.push(`| ${project} | ${workersDevUrl(project, opts.pr)} | ${commit} |`);
    } else if (recorded.state === "failure") {
      rows.push(`| ${project} | [Failed to deploy](${recorded.logUrl}) | ${commit} |`);
    }
  }
  const comments = yield* client
    .get(`/issues/${opts.pr}/comments`, { urlParams: { per_page: 100 } })
    .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Comments)));
  const existing = comments.find(
    (item) => item.user.login === "github-actions[bot]" && item.body.startsWith(COMMENT_MARKER),
  );
  if (rows.length === 0) {
    if (existing !== undefined) {
      yield* client.del(`/issues/comments/${existing.id}`);
    }
    return;
  }
  const body = [
    COMMENT_MARKER,
    "| Cloudflare | Preview | Commit |",
    "| --- | --- | --- |",
    ...rows,
  ].join("\n");
  if (existing?.body === body) {
    return;
  }
  const request =
    existing === undefined
      ? HttpClientRequest.post(`/issues/${opts.pr}/comments`)
      : HttpClientRequest.patch(`/issues/comments/${existing.id}`);
  yield* client.execute(HttpClientRequest.bodyJsonUnsafe(request, { body }));
});

const Env = Config.all({
  /** `opened`, `closed`, … */
  action: Config.String("PR_ACTION").pipe(Config.withDefault("")),
  event: Config.String("GITHUB_EVENT_NAME"),
  /** Empty for a push or a run by hand. */
  pr: Config.String("PR_NUMBER").pipe(
    Config.withDefault(""),
    Config.map((text) => (text === "" ? null : Number(text))),
  ),
  repository: Config.NonEmptyString("GITHUB_REPOSITORY"),
  sha: Config.NonEmptyString("DEPLOY_SHA"),
  token: Config.Redacted("GH_TOKEN"),
});

/** The client the functions above want: this repository's API, failing on anything but a 2xx. */
const repositoryClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function* () {
    const env = yield* Env;
    return (yield* HttpClient.HttpClient).pipe(
      HttpClient.mapRequest((request) =>
        request.pipe(
          HttpClientRequest.prependUrl(`https://api.github.com/repos/${env.repository}`),
          HttpClientRequest.bearerToken(env.token),
          HttpClientRequest.acceptJson,
        ),
      ),
      HttpClient.filterStatusOk,
    );
  }),
);

/**
 * What the workflow runs: `plan` prints its jobs as step outputs, `comment`
 * writes the pull request's comment. Only outputs go to stdout, which the
 * workflow hands to GitHub; reasons and errors go to stderr.
 */
export const cloudflare = Effect.fn("cloudflare")(
  function* (command: string | undefined) {
    const env = yield* Env;
    if (command === "comment" && env.pr !== null) {
      return yield* comment({ pr: env.pr });
    }
    const jobs = yield* plan({
      closed: env.action === "closed",
      force: env.event === "workflow_dispatch",
      pr: env.pr,
      sha: env.sha,
    });
    const all = [...jobs.deploy, ...jobs.remove];
    yield* Console.log(`deploy=${JSON.stringify(jobs.deploy.map((job) => job.project))}`);
    yield* Console.log(`remove=${JSON.stringify(jobs.remove.map((job) => job.project))}`);
    yield* Console.log(`jobs=${JSON.stringify(Record.fromIterableBy(all, (job) => job.project))}`);
  },
  Effect.provide(repositoryClient),
  Effect.tapCause((cause) => Console.error(Cause.pretty(cause))),
);
