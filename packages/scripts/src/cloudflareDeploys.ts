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
import { Cause, Config, Console, DateTime, Effect, Layer, Record, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { buildInputsHash } from "./buildInputs.ts";
import {
  CLOUDFLARE_PROJECTS,
  type CloudflareProject,
  PRODUCTION_SITES,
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
  /** When that state was recorded. */
  updated: Schema.NullOr(Schema.DateTimeUtc),
});
type Recorded = typeof Recorded.Type;

const NOTHING_RECORDED: Recorded = {
  id: null,
  inputs: null,
  logUrl: "",
  sha: "",
  state: "none",
  updated: null,
};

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
const Statuses = Schema.Array(
  Schema.Struct({
    created_at: Schema.DateTimeUtcFromString,
    log_url: Schema.String,
    state: Schema.String,
  }),
);
const Comments = Schema.Array(
  Schema.Struct({
    body: Schema.String,
    id: Schema.Number,
    user: Schema.Struct({ login: Schema.String }),
  }),
);

/** The newest status of a recorded deploy; none until it has succeeded or failed. */
const readStatus = Effect.fn("readStatus")(function* (deployment: number) {
  const client = yield* HttpClient.HttpClient;
  const [status] = yield* client
    .get(`/deployments/${deployment}/statuses`, { urlParams: { per_page: 1 } })
    .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Statuses)));
  return status;
});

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
  const status = yield* readStatus(deployment.id);
  return {
    id: deployment.id,
    inputs: deployment.payload.inputs,
    logUrl: status?.log_url ?? "",
    sha: deployment.sha,
    state: status?.state ?? "pending",
    updated: status?.created_at ?? null,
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
      jobs[action].push({
        ...place(project, opts.pr),
        deployment: recorded.id,
        dir,
        inputs,
        project,
        sentryDsnVariable: `${project.toUpperCase().replaceAll("-", "_")}_SENTRY_DSN`,
        sha: opts.sha,
        url: workersDevUrl(project, opts.pr),
      });
    }
  }
  return jobs;
});

const COMMENT_MARKER = "<!-- cloudflare-previews -->";

/** The plan's step outputs, as the comment's jobs get them. */
const PlanOutputs = Schema.fromJsonString(
  Schema.Struct({
    deploy: Schema.fromJsonString(Schema.Array(Schema.String)),
    jobs: Schema.fromJsonString(
      Schema.Record(
        Schema.String,
        Schema.Struct({ deployment: Schema.NullOr(Schema.Number), sha: Schema.String }),
      ),
    ),
  }),
);

const CommentEnv = Config.all({
  plan: Config.schema(PlanOutputs, "PLAN"),
  repository: Config.NonEmptyString("GITHUB_REPOSITORY"),
  runId: Config.NonEmptyString("GITHUB_RUN_ID"),
});

const STATUSES = {
  building: { dot: "🟡", text: "Building" },
  failed: { dot: "🔴", text: "Failed" },
  ready: { dot: "🟢", text: "Ready" },
} as const satisfies Record<string, { dot: string; text: string }>;

type Row = {
  logUrl: string;
  /** Its address shows this commit or, while that builds, an earlier one. */
  previewed: boolean;
  sha: string;
  status: keyof typeof STATUSES;
  updated: DateTime.Utc;
};

/** Whether an earlier deploy is still up: failed ones and the one starting now leave it be. */
const hasPreview = Effect.fn("hasPreview")(function* (opts: {
  pr: number;
  project: CloudflareProject;
}) {
  const client = yield* HttpClient.HttpClient;
  const { environment, task } = place(opts.project, opts.pr);
  const deployments = yield* client
    .get("/deployments", { urlParams: { environment, per_page: 10, task } })
    .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Deployments)));
  for (const deployment of deployments) {
    const status = yield* readStatus(deployment.id);
    if (status?.state === "success" || status?.state === "inactive") {
      return status.state === "success";
    }
  }
  return false;
});

/** What the comment says of one project; `null` when it has no preview. */
const readRow = Effect.fn("readRow")(function* (opts: {
  building: boolean;
  pr: number;
  project: CloudflareProject;
}) {
  const { plan: planned, repository, runId } = yield* CommentEnv;
  const runUrl = `https://github.com/${repository}/actions/runs/${runId}`;
  const now = yield* DateTime.now;
  const job = planned.jobs[opts.project];
  const deploys = planned.deploy.includes(opts.project);
  if (opts.building && job !== undefined) {
    if (!deploys) {
      return null; // It is being removed.
    }
    return {
      logUrl: runUrl,
      previewed: yield* hasPreview(opts),
      sha: job.sha,
      status: "building",
      updated: now,
    } satisfies Row;
  }
  const recorded = yield* readRecorded(opts);
  if (deploys && job !== undefined && recorded.id === job.deployment) {
    // It failed before it could make a record, so the newest is an older deploy's.
    return {
      logUrl: runUrl,
      previewed: false,
      sha: job.sha,
      status: "failed",
      updated: now,
    } satisfies Row;
  }
  if (/^(?:none|inactive)$/.test(recorded.state)) {
    return null;
  }
  // Anything but a success is a failure: nothing is being deployed any more.
  const ready = recorded.state === "success";
  return {
    logUrl: recorded.logUrl || runUrl,
    previewed: ready,
    sha: recorded.sha,
    status: ready ? "ready" : "failed",
    updated: recorded.updated ?? now,
  } satisfies Row;
});

/** Keeps text from outside from being read as Markdown or HTML. */
function escape(text: string) {
  return text.replaceAll(/[^\w ,:/.-]/gu, (character) => `&#${character.codePointAt(0)};`);
}

function projectCell(project: CloudflareProject) {
  const { icon, url } = PRODUCTION_SITES[project];
  const image = `<sup><img src="${icon}" width="16" height="16" align="middle" alt=""></sup>`;
  return `${icon === null ? "" : `<a href="${url}">${image}</a>&nbsp;`}[${project}](${url})`;
}

/**
 * Writes, updates or deletes the pull request's one comment. The workflow does
 * so twice: when it knows what it will deploy (`building`), and after, from what
 * is recorded. Alchemy's own `GitHub.Comment` would not do: the deploy writes it,
 * so it can't say that one is building or failed, and there would be one per project.
 */
const comment = Effect.fn("comment")(function* (opts: { building: boolean; pr: number }) {
  const client = yield* HttpClient.HttpClient;
  const { repository } = yield* CommentEnv;
  const rows: Array<string> = [];
  const skipped: Array<string> = [];
  for (const project of Record.keys(CLOUDFLARE_PROJECTS)) {
    const row = yield* readRow({ ...opts, project });
    if (row === null) {
      skipped.push(projectCell(project));
      continue;
    }
    const time = DateTime.formatUtc(row.updated, {
      day: "numeric",
      hour: "2-digit",
      hourCycle: "h23",
      locale: "en-US",
      minute: "2-digit",
      month: "short",
    });
    const { dot, text } = STATUSES[row.status];
    const cells = [
      projectCell(project),
      `${dot}&nbsp;[${text}](${escape(row.logUrl)})`,
      row.previewed ? `[Preview](${workersDevUrl(project, opts.pr)})` : "",
      `[\`${escape(row.sha.slice(0, 7))}\`](https://github.com/${repository}/commit/${escape(row.sha)})`,
      `<relative-time datetime="${DateTime.formatIso(row.updated)}">${time} UTC</relative-time>`,
    ];
    rows.push(`| ${cells.join(" | ")} |`);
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
    "**Cloudflare previews**",
    "",
    "| Project | Status | Preview | Commit | Updated |",
    "| :-- | :-- | :-- | :-- | :-- |",
    ...rows,
    ...(skipped.length === 0
      ? []
      : [
          "",
          `<details><summary>${skipped.length} skipped</summary>`,
          "",
          `Same as on \`main\`: ${skipped.join(", ")}`,
          "",
          "</details>",
        ]),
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
 * What the workflow runs: `plan` prints its jobs as step outputs, `announce`
 * and `comment` write the pull request's comment, before and after the deploys.
 * Only outputs go to stdout, which the workflow hands to GitHub; reasons and
 * errors go to stderr.
 */
export const cloudflare = Effect.fn("cloudflare")(
  function* (command: string | undefined) {
    const env = yield* Env;
    if ((command === "announce" || command === "comment") && env.pr !== null) {
      return yield* comment({ building: command === "announce", pr: env.pr });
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
