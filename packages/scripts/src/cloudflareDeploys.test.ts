import { describe, expect, it } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { TestConsole } from "effect/testing";
import { buildInputsHash } from "./buildInputs.ts";
import { cloudflare, decide } from "./cloudflareDeploys.ts";
import { workersDevUrl } from "./cloudflareProjects.ts";
import { edit, fakeGit, FILES, type Files } from "./test/fakeRepository.ts";

const REPOSITORY = "https://api.github.com/repos/owner/repo";

type FakeDeploy = { inputs: string | null; state: string | null };
type FakeComment = { body: string; id: number; login: string };
type FakeGitHub = {
  layer: Layer.Layer<HttpClient.HttpClient>;
  writes: Array<string>;
};
type FakeDeploys = Readonly<Record<string, FakeDeploy>>;

/** GitHub as the scripts see it: one recorded deploy per environment, and the comments. */
function fakeGitHub(opts: { comments: ReadonlyArray<FakeComment>; deploys: FakeDeploys }) {
  const writes: Array<string> = [];
  const environments = Object.keys(opts.deploys);
  const read = (request: HttpClientRequest.HttpClientRequest) => {
    const params = Object.fromEntries(request.urlParams.params);
    const [resource, id = String(params.environment)] = request.url
      .replace(`${REPOSITORY}/`, "")
      .split("/");
    if (resource === "issues") {
      return Response.json(opts.comments.map((item) => ({ ...item, user: { login: item.login } })));
    }
    const index = environments.includes(id) ? environments.indexOf(id) : Number(id);
    const deploy = opts.deploys[environments[index] ?? ""];
    if (deploy === undefined) {
      return Response.json([]);
    }
    return Response.json([
      environments.includes(id)
        ? { id: index, payload: { inputs: deploy.inputs }, sha: "abcdef1234567" }
        : { log_url: "https://log.test", state: deploy.state },
    ]);
  };
  const client = HttpClient.make((request) =>
    Effect.promise(async () => {
      if (request.method === "GET") {
        return HttpClientResponse.fromWeb(request, read(request));
      }
      const sent = HttpClientRequest.toWeb(request).pipe(Effect.runSync);
      writes.push(`${sent.method} ${sent.url.replace(REPOSITORY, "")} ${await sent.text()}`.trim());
      return HttpClientResponse.fromWeb(request, Response.json({}));
    }),
  );
  return { layer: Layer.succeed(HttpClient.HttpClient, client), writes } satisfies FakeGitHub;
}

const PREVIEW = "Cloudflare preview – sous-vide-guide";
const PRODUCTION = "Cloudflare production – sous-vide-guide";
const PAGE = "projects/sous-vide-guide/web/src/page.ts";

describe("decide", () => {
  it.each([
    {
      expected: "deploy",
      name: "a first deploy",
      opts: { base: "m", inputs: "a", recorded: { inputs: null, state: "none" } },
    },
    {
      expected: "deploy",
      name: "new content",
      opts: { base: "m", inputs: "b", recorded: { inputs: "a", state: "success" } },
    },
    {
      expected: "keep",
      name: "the same content",
      opts: { base: "m", inputs: "a", recorded: { inputs: "a", state: "success" } },
    },
    {
      expected: "deploy",
      name: "a failed deploy",
      opts: { base: "m", inputs: "a", recorded: { inputs: "a", state: "failure" } },
    },
    {
      expected: "deploy",
      name: "a deploy cut short",
      opts: { base: "m", inputs: "a", recorded: { inputs: "a", state: "in_progress" } },
    },
    {
      expected: "deploy",
      name: "a removed preview",
      opts: { base: "m", inputs: "a", recorded: { inputs: "a", state: "inactive" } },
    },
    {
      expected: "deploy",
      name: "an unreadable record",
      opts: { base: "m", inputs: "a", recorded: { inputs: null, state: "unknown" } },
    },
    {
      expected: "deploy",
      name: "unknown inputs",
      opts: { base: null, inputs: null, recorded: { inputs: null, state: "success" } },
    },
    {
      expected: "keep",
      name: "nothing changed since main",
      opts: { base: "m", inputs: "m", recorded: { inputs: null, state: "none" } },
    },
    {
      expected: "remove",
      name: "a change taken back",
      opts: { base: "m", inputs: "m", recorded: { inputs: "a", state: "success" } },
    },
    {
      expected: "remove",
      name: "a change taken back after a failure",
      opts: { base: "m", inputs: "m", recorded: { inputs: "a", state: "failure" } },
    },
    {
      expected: "keep",
      name: "taken back, already removed",
      opts: { base: "m", inputs: "m", recorded: { inputs: "a", state: "inactive" } },
    },
  ] as const)("$name: $expected", (row) => {
    expect(decide(row.opts)).toBe(row.expected);
  });
});

type Run = {
  closed: boolean;
  deploys: FakeDeploys;
  /** `null` when the commit is gone, as after a merge that deleted the branch. */
  head: Files | null;
  pr: number | null;
};

const Jobs = Schema.Record(
  Schema.String,
  Schema.Struct({
    deployment: Schema.NullOr(Schema.Number),
    dir: Schema.String,
    environment: Schema.String,
    inputs: Schema.NullOr(Schema.String),
    project: Schema.String,
    secretsPrefix: Schema.String,
    sentryDsnVariable: Schema.String,
    sha: Schema.String,
    stage: Schema.String,
    task: Schema.String,
    url: Schema.String,
  }),
);

/** The environment the workflow runs the script in. */
function workflowEnv(opts: { action: string; event: string; pr: number | null }) {
  return ConfigProvider.layer(
    ConfigProvider.fromUnknown({
      DEPLOY_SHA: "head",
      GH_TOKEN: "token",
      GITHUB_EVENT_NAME: opts.event,
      GITHUB_REPOSITORY: "owner/repo",
      PR_ACTION: opts.action,
      PR_NUMBER: String(opts.pr ?? ""),
    }),
  );
}

/** Plans `head` for a pull request, or for production, and reads back the step outputs. */
const planned = Effect.fnUntraced(function* (run: Run & { event: string }) {
  const before = (yield* TestConsole.logLines).length;
  yield* cloudflare("plan").pipe(
    Effect.provide(
      Layer.mergeAll(
        fakeGitHub({ comments: [], deploys: run.deploys }).layer,
        fakeGit(run.head === null ? { main: FILES } : { head: run.head, main: FILES }),
        workflowEnv({
          action: run.closed ? "closed" : "synchronize",
          event: run.event,
          pr: run.pr,
        }),
      ),
    ),
  );
  const outputs = new Map(
    (yield* TestConsole.logLines)
      .slice(before)
      .map(String)
      .map((line) => [line.split("=")[0], line.slice(line.indexOf("=") + 1)] as const),
  );
  const jobs = yield* Schema.decodeUnknownEffect(Schema.fromJsonString(Jobs))(outputs.get("jobs"));
  const jobsOf = Effect.fnUntraced(function* (output: string) {
    const names = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(Schema.Array(Schema.String)),
    )(outputs.get(output));
    return names.flatMap((name) => jobs[name] ?? []);
  });
  return { deploy: yield* jobsOf("deploy"), remove: yield* jobsOf("remove") };
});

const inputsOf = (files: Files) =>
  buildInputsHash({ projectDir: "projects/sous-vide-guide", sha: "head" }).pipe(
    Effect.provide(fakeGit({ head: files })),
  );

describe("plan", () => {
  it.effect("a pull request deploys only the projects it changes", () =>
    Effect.gen(function* () {
      const head = edit([PAGE, "page", "new page"]);
      const jobs = yield* planned({
        closed: false,
        deploys: {},
        event: "pull_request",
        head,
        pr: 7,
      });

      expect(jobs.remove).toEqual([]);
      expect(jobs.deploy).toEqual([
        {
          deployment: null,
          dir: "projects/sous-vide-guide",
          environment: PREVIEW,
          inputs: yield* inputsOf(head),
          project: "sous-vide-guide",
          secretsPrefix: "SOUS_VIDE_GUIDE_PREVIEW",
          sentryDsnVariable: "SOUS_VIDE_GUIDE_SENTRY_DSN",
          sha: "head",
          stage: "pr-7",
          task: "pr-7",
          url: "https://pr-7-sous-vide-guide.kattcorp.workers.dev",
        },
      ]);
    }),
  );

  it.effect("a push that changes no build input keeps the preview", () =>
    Effect.gen(function* () {
      const inputs = yield* inputsOf(edit([PAGE, "page", "new page"]));
      const head = edit(
        [PAGE, "page", "new page"],
        ["projects/sous-vide-guide/web/README.md", "docs", "new docs"],
      );
      const deploys = { [PREVIEW]: { inputs, state: "success" } } satisfies FakeDeploys;

      expect(
        yield* planned({ closed: false, deploys, event: "pull_request", head, pr: 7 }),
      ).toEqual({
        deploy: [],
        remove: [],
      });
    }),
  );

  it.effect("a change taken back removes the preview", () =>
    Effect.gen(function* () {
      const deploys = { [PREVIEW]: { inputs: "old", state: "success" } } satisfies FakeDeploys;
      const jobs = yield* planned({
        closed: false,
        deploys,
        event: "pull_request",
        head: FILES,
        pr: 7,
      });

      expect(jobs.deploy).toEqual([]);
      expect(jobs.remove.map((job) => [job.stage, job.deployment])).toEqual([["pr-7", 0]]);
    }),
  );

  it.effect("a merged pull request removes its previews, though its commit is gone", () =>
    Effect.gen(function* () {
      const deploys = {
        "Cloudflare preview – marvetta": { inputs: "a", state: "failure" },
        [PREVIEW]: { inputs: "b", state: "success" },
      } satisfies FakeDeploys;
      const jobs = yield* planned({
        closed: true,
        deploys,
        event: "pull_request",
        head: null,
        pr: 7,
      });

      expect(jobs.deploy).toEqual([]);
      expect(jobs.remove.map((job) => `${job.project} ${job.stage}`)).toEqual([
        "marvetta pr-7",
        "sous-vide-guide pr-7",
      ]);
    }),
  );

  it.effect("an error goes to the log, not among the step outputs", () =>
    Effect.gen(function* () {
      const run = planned({
        closed: false,
        deploys: {},
        event: "pull_request",
        head: null,
        pr: 7,
      });
      const error = yield* Effect.flip(run);

      expect(error).toMatchObject({ message: expect.stringContaining("git merge-base") });
      expect(yield* TestConsole.logLines).toEqual([]);
      expect(String((yield* TestConsole.errorLines).at(-1))).toContain("git merge-base");
    }),
  );

  it.effect("production deploys what differs from its last good deploy", () =>
    Effect.gen(function* () {
      const inputs = yield* inputsOf(FILES);
      const good = { [PRODUCTION]: { inputs, state: "success" } } satisfies FakeDeploys;
      const failed = { [PRODUCTION]: { inputs, state: "failure" } } satisfies FakeDeploys;
      const stages = (jobs: { deploy: ReadonlyArray<{ project: string; stage: string }> }) =>
        jobs.deploy.map((job) => `${job.project} ${job.stage}`);

      const same = yield* planned({
        closed: false,
        deploys: good,
        event: "push",
        head: FILES,
        pr: null,
      });
      const again = yield* planned({
        closed: false,
        deploys: failed,
        event: "push",
        head: FILES,
        pr: null,
      });
      expect(stages(same)).toEqual(["marvetta prod"]);
      expect(stages(again)).toEqual(["marvetta prod", "sous-vide-guide prod"]);

      // "Run workflow" deploys whatever is recorded.
      const byHand = yield* planned({
        closed: false,
        deploys: good,
        event: "workflow_dispatch",
        head: FILES,
        pr: null,
      });
      expect(stages(byHand)).toEqual([
        "isbabyoutyet prod",
        "marvetta prod",
        "sous-vide-guide prod",
      ]);
      expect(byHand.deploy[0]?.secretsPrefix).toBe("ISBABYOUTYET_PRODUCTION");
    }),
  );

  it.effect("a branch from before the project moved here is left alone", () =>
    Effect.gen(function* () {
      const old = Object.fromEntries(
        Object.entries(FILES).filter(([path]) => !path.endsWith("alchemy.run.ts")),
      );
      expect(
        yield* planned({ closed: false, deploys: {}, event: "pull_request", head: old, pr: 7 }),
      ).toEqual({
        deploy: [],
        remove: [],
      });
    }),
  );
});

describe("comment", () => {
  const TABLE = [
    "<!-- cloudflare-previews -->",
    "| Cloudflare | Preview | Commit |",
    "| --- | --- | --- |",
    `| sous-vide-guide | ${workersDevUrl("sous-vide-guide", 7)} | \`abcdef1\` |`,
  ].join("\n");
  const existing: FakeComment = { body: TABLE, id: 5, login: "github-actions[bot]" };
  const live = { [PREVIEW]: { inputs: "a", state: "success" } } satisfies FakeDeploys;

  const written = Effect.fnUntraced(function* (opts: Parameters<typeof fakeGitHub>[0]) {
    const gitHub = fakeGitHub(opts);
    yield* cloudflare("comment").pipe(
      Effect.provide(
        Layer.mergeAll(
          gitHub.layer,
          fakeGit({}),
          workflowEnv({ action: "opened", event: "pull_request", pr: 7 }),
        ),
      ),
    );
    return gitHub.writes;
  });

  it.effect("is written once, and left alone while nothing changes", () =>
    Effect.gen(function* () {
      expect(yield* written({ comments: [], deploys: live })).toEqual([
        `POST /issues/7/comments ${JSON.stringify({ body: TABLE })}`,
      ]);
      expect(yield* written({ comments: [existing], deploys: live })).toEqual([]);
    }),
  );

  it.effect("is updated in place, and says when a deploy failed", () =>
    Effect.gen(function* () {
      const deploys = { [PREVIEW]: { inputs: "b", state: "failure" } } satisfies FakeDeploys;
      const [write, ...others] = yield* written({ comments: [existing], deploys });

      expect(others).toEqual([]);
      expect(write).toContain("PATCH /issues/comments/5");
      expect(write).toContain("[Failed to deploy](https://log.test)");
    }),
  );

  it.effect("is not written without a preview, and is deleted with the last one", () =>
    Effect.gen(function* () {
      const deploys = { [PREVIEW]: { inputs: "a", state: "inactive" } } satisfies FakeDeploys;

      expect(yield* written({ comments: [], deploys })).toEqual([]);
      expect(yield* written({ comments: [existing], deploys })).toEqual([
        "DELETE /issues/comments/5",
      ]);
    }),
  );
});
