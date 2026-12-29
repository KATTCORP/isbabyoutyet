import { describe, expect, it } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { TestConsole } from "effect/testing";
import { buildInputsHash } from "./buildInputs.ts";
import { cloudflare, decide } from "./cloudflareDeploys.ts";
import { edit, fakeGit, FILES, type Files } from "./test/fakeRepository.ts";

const REPOSITORY = "https://api.github.com/repos/owner/repo";

/** `state: null` has a record, but nothing of how it went. */
type FakeDeploy = {
  /** The state of the deploy before it. */
  earlier?: string;
  inputs: string | null;
  logUrl?: string;
  state: string | null;
};
/** Added to a deploy's id for that of the one before it. */
const EARLIER = 100;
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
    const index = environments.includes(id) ? environments.indexOf(id) : Number(id) % EARLIER;
    const deploy = opts.deploys[environments[index] ?? ""];
    if (deploy === undefined) {
      return Response.json([]);
    }
    if (environments.includes(id)) {
      return Response.json([
        { id: index, payload: { inputs: deploy.inputs }, sha: "abcdef1234567" },
        ...(deploy.earlier === undefined
          ? []
          : [{ id: index + EARLIER, payload: { inputs: null }, sha: "0123456789abc" }]),
      ]);
    }
    const state = Number(id) < EARLIER ? deploy.state : deploy.earlier;
    return Response.json(
      state === null
        ? []
        : [
            {
              created_at: "2026-12-29T17:40:45Z",
              log_url: deploy.logUrl ?? "https://log.test",
              state,
            },
          ],
    );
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
    sentryDsnVariable: Schema.String,
    sha: Schema.String,
    stage: Schema.String,
    task: Schema.String,
    url: Schema.String,
  }),
);

/** The environment the workflow runs the script in. */
function workflowEnv(opts: { action: string; event: string; plan?: string; pr: number | null }) {
  return ConfigProvider.layer(
    ConfigProvider.fromUnknown({
      DEPLOY_SHA: "head",
      GH_TOKEN: "token",
      GITHUB_EVENT_NAME: opts.event,
      GITHUB_REPOSITORY: "owner/repo",
      GITHUB_RUN_ID: "42",
      PLAN: opts.plan,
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
      expect(stages(byHand)).toEqual(["marvetta prod", "sous-vide-guide prod"]);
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
  const MARVETTA = "Cloudflare preview – marvetta";
  const SOUS_VIDE_CELL =
    '<a href="https://sous-vide.katt.dev"><sup><img src="https://sous-vide.katt.dev/favicon-32x32.png" width="16" height="16" align="middle" alt=""></sup></a>&nbsp;[sous-vide-guide](https://sous-vide.katt.dev)';
  const MARVETTA_CELL = "[marvetta](https://marvetta.com)";
  const PREVIEW_LINK = "[Preview](https://pr-7-sous-vide-guide.kattcorp.workers.dev)";
  const OLD_COMMIT = "[`abcdef1`](https://github.com/owner/repo/commit/abcdef1234567)";
  const NEW_COMMIT = "[`fedcba7`](https://github.com/owner/repo/commit/fedcba7654321)";
  const RUN = "https://github.com/owner/repo/actions/runs/42";
  const RECORDED_AT =
    '<relative-time datetime="2026-12-29T17:40:45.000Z">Dec 29, 17:40 UTC</relative-time>';
  // The test clock's time.
  const NOW = '<relative-time datetime="1970-01-01T00:00:00.000Z">Jan 1, 00:00 UTC</relative-time>';

  const body = (...rows: ReadonlyArray<string>) =>
    [
      "<!-- cloudflare-previews -->",
      "**Cloudflare previews**",
      "",
      "| Project | Status | Preview | Commit | Updated |",
      "| :-- | :-- | :-- | :-- | :-- |",
      ...rows,
    ].join("\n");
  const skipped = (cell: string) =>
    [
      "",
      "<details><summary>1 skipped</summary>",
      "",
      `Same as on \`main\`: ${cell}`,
      "",
      "</details>",
    ].join("\n");
  const row = (...cells: ReadonlyArray<string>) => `| ${cells.join(" | ")} |`;

  const READY = [
    body(
      row(
        SOUS_VIDE_CELL,
        "🟢&nbsp;[Ready](https://log.test)",
        PREVIEW_LINK,
        OLD_COMMIT,
        RECORDED_AT,
      ),
    ),
    skipped(MARVETTA_CELL),
  ].join("\n");
  const existing: FakeComment = { body: READY, id: 5, login: "github-actions[bot]" };
  const live = { [PREVIEW]: { inputs: "a", state: "success" } } satisfies FakeDeploys;

  /** What the plan hands on: `deployment` is the newest record it saw. */
  const plan = (jobs: {
    deploy?: Readonly<Record<string, number | null>>;
    remove?: Readonly<Record<string, number | null>>;
  }) =>
    JSON.stringify({
      deploy: JSON.stringify(Object.keys(jobs.deploy ?? {})),
      jobs: JSON.stringify(
        Object.fromEntries(
          Object.entries({ ...jobs.deploy, ...jobs.remove }).map(([project, deployment]) => [
            project,
            { deployment, sha: "fedcba7654321" },
          ]),
        ),
      ),
      remove: JSON.stringify(Object.keys(jobs.remove ?? {})),
    });

  const written = Effect.fnUntraced(function* (
    opts: Parameters<typeof fakeGitHub>[0] & { command?: "announce"; plan?: string },
  ) {
    const gitHub = fakeGitHub(opts);
    yield* cloudflare(opts.command ?? "comment").pipe(
      Effect.provide(
        Layer.mergeAll(
          gitHub.layer,
          fakeGit({}),
          workflowEnv({
            action: "opened",
            event: "pull_request",
            plan: opts.plan ?? plan({}),
            pr: 7,
          }),
        ),
      ),
    );
    return gitHub.writes;
  });
  const post = (text: string) => [`POST /issues/7/comments ${JSON.stringify({ body: text })}`];
  const patch = (text: string) => [`PATCH /issues/comments/5 ${JSON.stringify({ body: text })}`];

  it.effect("is written once, and left alone while nothing changes", () =>
    Effect.gen(function* () {
      expect(yield* written({ comments: [], deploys: live })).toEqual(post(READY));
      expect(yield* written({ comments: [existing], deploys: live })).toEqual([]);
    }),
  );

  it.effect("is updated in place, and says when a deploy failed", () =>
    Effect.gen(function* () {
      const deploys = { [PREVIEW]: { inputs: "b", state: "failure" } } satisfies FakeDeploys;

      expect(yield* written({ comments: [existing], deploys })).toEqual(
        patch(
          `${body(row(SOUS_VIDE_CELL, "🔴&nbsp;[Failed](https://log.test)", "", OLD_COMMIT, RECORDED_AT))}\n${skipped(MARVETTA_CELL)}`,
        ),
      );
    }),
  );

  it.effect("says what is building, with a link only to an earlier good preview", () =>
    Effect.gen(function* () {
      const building = (preview: string) =>
        `${body(row(SOUS_VIDE_CELL, `🟡&nbsp;[Building](${RUN})`, preview, NEW_COMMIT, NOW))}\n${skipped(MARVETTA_CELL)}`;

      const first = yield* written({
        command: "announce",
        comments: [],
        deploys: {},
        plan: plan({ deploy: { "sous-vide-guide": null } }),
      });
      expect(first).toEqual(post(building("")));

      const again = Effect.fnUntraced(function* (deploy: FakeDeploy) {
        return yield* written({
          command: "announce",
          comments: [existing],
          deploys: { [PREVIEW]: deploy },
          plan: plan({ deploy: { "sous-vide-guide": 0 } }),
        });
      });
      const linked = patch(building(PREVIEW_LINK));
      const unlinked = patch(building(""));
      expect(yield* again({ inputs: "a", state: "success" })).toEqual(linked);
      expect(yield* again({ earlier: "success", inputs: "a", state: "failure" })).toEqual(linked);
      // The deploy beside this has made its record already.
      expect(yield* again({ earlier: "success", inputs: "a", state: null })).toEqual(linked);
      expect(yield* again({ inputs: "a", state: "failure" })).toEqual(unlinked);
      // Removed since, then built again.
      expect(yield* again({ earlier: "inactive", inputs: "a", state: null })).toEqual(unlinked);
    }),
  );

  it.effect("while one builds, keeps the ready ones and drops those being removed", () =>
    Effect.gen(function* () {
      const deploys = {
        ...live,
        [MARVETTA]: { inputs: "a", state: "success" },
      } satisfies FakeDeploys;
      const marvetta = row(
        MARVETTA_CELL,
        `🟡&nbsp;[Building](${RUN})`,
        "[Preview](https://pr-7-marvetta.kattcorp.workers.dev)",
        NEW_COMMIT,
        NOW,
      );
      const announced = (jobs: Parameters<typeof plan>[0]) =>
        written({ command: "announce", comments: [], deploys, plan: plan(jobs) });

      expect(yield* announced({ deploy: { marvetta: 1 } })).toEqual(
        post(
          body(
            marvetta,
            row(
              SOUS_VIDE_CELL,
              "🟢&nbsp;[Ready](https://log.test)",
              PREVIEW_LINK,
              OLD_COMMIT,
              RECORDED_AT,
            ),
          ),
        ),
      );
      expect(
        yield* announced({ deploy: { marvetta: 1 }, remove: { "sous-vide-guide": 0 } }),
      ).toEqual(post(`${body(marvetta)}\n${skipped(SOUS_VIDE_CELL)}`));
    }),
  );

  it.effect("ends as failed when a deploy was cut short", () =>
    Effect.gen(function* () {
      const failed = (commit: string) =>
        `${body(row(SOUS_VIDE_CELL, `🔴&nbsp;[Failed](${RUN})`, "", commit, NOW))}\n${skipped(MARVETTA_CELL)}`;

      // Before it made a record: the newest is still the one the plan saw.
      const early = plan({ deploy: { "sous-vide-guide": 0 } });
      expect(yield* written({ comments: [existing], deploys: live, plan: early })).toEqual(
        patch(failed(NEW_COMMIT)),
      );
      const first = plan({ deploy: { "sous-vide-guide": null } });
      expect(yield* written({ comments: [existing], deploys: {}, plan: first })).toEqual(
        patch(failed(NEW_COMMIT)),
      );

      // After: its record says nothing of how it went.
      const deploys = { [PREVIEW]: { inputs: "b", state: null } } satisfies FakeDeploys;
      expect(yield* written({ comments: [existing], deploys, plan: first })).toEqual(
        patch(failed(OLD_COMMIT)),
      );
    }),
  );

  it.effect("escapes what it is given", () =>
    Effect.gen(function* () {
      const logUrl = "https://log.test/) | <img src=x> [x";
      const deploys = {
        [PREVIEW]: { inputs: "a", logUrl, state: "failure" },
      } satisfies FakeDeploys;
      const [write] = yield* written({ comments: [], deploys });

      expect(write).toContain(
        "(https://log.test/&#41; &#124; &#60;img src&#61;x&#62; &#91;x) |  |",
      );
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
