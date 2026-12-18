import { describe, expect, it } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Predicate, Result } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import type { HttpClientRequest } from "effect/http";
import { TestConsole } from "effect/testing";
import { LOG_STREAM_TOPICS, setupConvexLogStream } from "./logStream";

const DEPLOYMENT_URL = "https://happy-otter-123.eu-west-1.convex.cloud";
const ENDPOINT = "https://example.test/api/logs/convex";
const INTEGRATIONS = `${DEPLOYMENT_URL}/api/v1/integrations`;
const HMAC_SECRET = "hmac-secret-from-convex";
const ENV = {
  CONVEX_DEPLOY_KEY: "prod:happy-otter-123|key",
  VERCEL_PROJECT_ID: "prj_test",
  VERCEL_TEAM_ID: "team_test",
  VERCEL_TOKEN: "vercel-token-test",
} satisfies Record<string, string>;

/** A listed integration: Convex's fields, those the script reads. */
type Listed = {
  dsn?: string;
  format?: string;
  hmacSecret?: string;
  id: string;
  logStreamType: string;
  status?: { type: string };
  topics?: Array<string> | null;
  url?: string;
};

/** What the fake APIs were asked: method, URL, Authorization and JSON body. */
type Call = { authorization: string | undefined; body: string | null; method: string; url: string };

function bodyOf(request: HttpClientRequest.HttpClientRequest) {
  return Predicate.isTagged(request.body, "Uint8Array")
    ? new TextDecoder().decode(request.body.body)
    : null;
}

type FakeApis = { calls: Array<Call>; layer: Layer.Layer<HttpClient.HttpClient> };

/** Convex with `integrations` already there, and Vercel; both record every call. */
function fakeApis(integrations: Array<Listed>, vercel = new Response("{}", { status: 201 })) {
  const calls: Array<Call> = [];
  const answer = (request: HttpClientRequest.HttpClientRequest) => {
    const url = new URL(request.url);
    if (url.hostname === "api.vercel.com") {
      return vercel;
    }
    if (request.method === "GET") {
      return Response.json(integrations);
    }
    if (request.method === "POST") {
      return Response.json({ hmacSecret: HMAC_SECRET, id: "new", logStreamType: "webhook" });
    }
    return Response.json({});
  };
  const layer = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.sync(() => {
        calls.push({
          authorization: request.headers.authorization,
          body: bodyOf(request),
          method: request.method,
          url: request.url + (request.urlParams.params.length > 0 ? "?…" : ""),
        });
        return HttpClientResponse.fromWeb(request, answer(request));
      }),
    ),
  );
  const apis: FakeApis = { calls, layer };
  return apis;
}

function run(apis: FakeApis, env: Record<string, string> = ENV) {
  return setupConvexLogStream({
    deploymentUrl: DEPLOYMENT_URL,
    endpoint: ENDPOINT,
    target: "production",
  }).pipe(
    Effect.provide(
      Layer.mergeAll(apis.layer, ConfigProvider.layer(ConfigProvider.fromUnknown(env))),
    ),
  );
}

const WANTED = {
  format: "json",
  logStreamType: "webhook",
  topics: [...LOG_STREAM_TOPICS],
  url: ENDPOINT,
} satisfies Omit<Listed, "id">;

const SENTRY: Listed = { id: "sentry", logStreamType: "sentry", status: { type: "active" } };

function vercelBody(calls: ReadonlyArray<Call>) {
  return JSON.parse(calls.at(-1)?.body ?? "null");
}

describe("setupConvexLogStream", () => {
  it.effect("creates the stream with the deploy key and stores Convex's secret on Vercel", () =>
    Effect.gen(function* () {
      const apis = fakeApis([SENTRY]);

      const stream = yield* run(apis);

      expect(stream).toEqual({ change: "created", id: "new" });
      // Sentry's exception integration is there already, so it is only listed.
      expect(apis.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
        `GET ${INTEGRATIONS}`,
        `GET ${INTEGRATIONS}`,
        `POST ${INTEGRATIONS}`,
        "POST https://api.vercel.com/v10/projects/prj_test/env?…",
      ]);
      expect(apis.calls[0]?.authorization).toBe("Convex prod:happy-otter-123|key");
      expect(JSON.parse(apis.calls[2]?.body ?? "null")).toEqual(WANTED);
      expect(apis.calls[3]?.authorization).toBe("Bearer vercel-token-test");
      expect(vercelBody(apis.calls)).toEqual({
        comment: "Signing secret of the Convex webhook log stream (pnpm setup:log-stream)",
        key: "CONVEX_LOG_STREAM_SECRET",
        target: ["production"],
        type: "sensitive",
        value: HMAC_SECRET,
      });
      // The secrets never reach the console.
      const printed = (yield* TestConsole.logLines).join("\n");
      expect(printed).toContain("Convex exception reporting to Sentry (unchanged)");
      expect(printed).toContain("(created)");
      expect(printed).not.toContain(HMAC_SECRET);
      expect(printed).not.toContain("|key");
    }),
  );

  it.effect("leaves a stream that already matches alone, and stores its secret again", () =>
    Effect.gen(function* () {
      const apis = fakeApis([
        SENTRY,
        {
          ...WANTED,
          hmacSecret: HMAC_SECRET,
          id: "wh",
          status: { type: "active" },
          topics: ["console"],
        },
      ]);

      const stream = yield* run(apis);

      expect(stream).toEqual({ change: "unchanged", id: "wh" });
      expect(apis.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST"]);
      expect(vercelBody(apis.calls).value).toBe(HMAC_SECRET);
    }),
  );

  it.effect.each([
    ["the endpoint's path on another host", { url: "https://old.example/api/logs/convex" }],
    ["every topic", { topics: null }],
    ["a failed stream", { status: { type: "failed" } }],
    ["JSON lines", { format: "jsonl" }],
  ] as const)("updates a stream with %s", ([, difference]) =>
    Effect.gen(function* () {
      const apis = fakeApis([
        SENTRY,
        { ...WANTED, hmacSecret: HMAC_SECRET, id: "wh", status: { type: "active" }, ...difference },
      ]);

      const stream = yield* run(apis);

      expect(stream).toEqual({ change: "updated", id: "wh" });
      expect(apis.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
        `GET ${INTEGRATIONS}`,
        `GET ${INTEGRATIONS}`,
        `PATCH ${INTEGRATIONS}/wh`,
        "POST https://api.vercel.com/v10/projects/prj_test/env?…",
      ]);
      expect(JSON.parse(apis.calls[2]?.body ?? "null")).toEqual(WANTED);
    }),
  );

  it.effect("finds the stream by its URL, and never re-points another tool's webhook", () =>
    Effect.gen(function* () {
      const foreign: Listed = {
        ...WANTED,
        hmacSecret: "someone else's",
        id: "axiom",
        status: { type: "active" },
        url: "https://logs.example/ingest",
      };
      const ours: Listed = {
        ...WANTED,
        hmacSecret: HMAC_SECRET,
        id: "wh",
        status: { type: "active" },
      };

      const found = fakeApis([SENTRY, foreign, ours]);
      expect(yield* run(found)).toEqual({ change: "unchanged", id: "wh" });
      expect(vercelBody(found.calls).value).toBe(HMAC_SECRET);

      const alone = fakeApis([SENTRY, foreign]);
      expect(yield* run(alone)).toEqual({ change: "created", id: "new" });
      expect(alone.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "POST"]);
      expect(vercelBody(alone.calls).value).toBe(HMAC_SECRET);
    }),
  );

  it.effect.each([
    ["Convex marked it failed", { status: { type: "failed" } }],
    ["it reports to another DSN", { dsn: "https://old@o1.ingest.sentry.io/9" }],
  ] as const)("updates Sentry's exception reporting when %s", ([, difference]) =>
    Effect.gen(function* () {
      const apis = fakeApis([{ ...SENTRY, ...difference }]);

      yield* run(apis, { ...ENV, SENTRY_DSN: "https://k@o1.ingest.sentry.io/2" });

      expect(apis.calls[1]?.method).toBe("PATCH");
      expect(apis.calls[1]?.url).toBe(`${INTEGRATIONS}/sentry`);
      expect(JSON.parse(apis.calls[1]?.body ?? "null")).toEqual({
        dsn: "https://k@o1.ingest.sentry.io/2",
        logStreamType: "sentry",
        tags: { runtime: "convex" },
      });
      expect((yield* TestConsole.logLines).join("\n")).toContain(
        "Convex exception reporting to Sentry (updated)",
      );
    }),
  );

  it.effect.each([
    ["paused", "paused"],
    ["still pending", "pending"],
  ] as const)(
    "leaves Sentry's exception reporting alone when it is %s, even with another DSN",
    ([, type]) =>
      Effect.gen(function* () {
        const apis = fakeApis([
          { ...SENTRY, dsn: "https://old@o1.ingest.sentry.io/9", status: { type } },
        ]);

        yield* run(apis, { ...ENV, SENTRY_DSN: "https://k@o1.ingest.sentry.io/2" });

        expect(apis.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "POST"]);
        expect((yield* TestConsole.logLines).join("\n")).toContain(
          "Convex exception reporting to Sentry (unchanged)",
        );
      }),
  );

  it.effect("leaves Sentry's exception reporting alone when it lists the same DSN", () =>
    Effect.gen(function* () {
      const dsn = "https://k@o1.ingest.sentry.io/2";
      const apis = fakeApis([{ ...SENTRY, dsn }]);

      yield* run(apis, { ...ENV, SENTRY_DSN: dsn });

      expect(apis.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "POST"]);
    }),
  );

  it.effect(
    "without SENTRY_DSN it stops before changing anything when Convex marked exceptions failed",
    () =>
      Effect.gen(function* () {
        const apis = fakeApis([{ ...SENTRY, status: { type: "failed" } }]);

        const result = yield* Effect.result(run(apis));

        expect(Result.isFailure(result) && result.failure.message).toBe(
          "The deployment has a failed Sentry integration: set SENTRY_DSN (the web app's VITE_SENTRY_DSN) to turn it on",
        );
        expect(apis.calls.map((call) => call.method)).toEqual(["GET"]);
      }),
  );

  it.effect("fails when the listed stream has no secret, before touching Vercel", () =>
    Effect.gen(function* () {
      const apis = fakeApis([SENTRY, { ...WANTED, id: "wh", status: { type: "active" } }]);

      const result = yield* Effect.result(run(apis));

      expect(Result.isFailure(result) && result.failure._tag).toBe("LogStreamSecretMissingError");
      expect(Result.isFailure(result) && result.failure.message).toContain("wh");
      expect(apis.calls).toHaveLength(2);
    }),
  );

  it.effect("turns on Sentry's exception reporting with SENTRY_DSN when it is off", () =>
    Effect.gen(function* () {
      const apis = fakeApis([]);

      const stream = yield* run(apis, { ...ENV, SENTRY_DSN: "https://k@o1.ingest.sentry.io/2" });

      expect(stream).toEqual({ change: "created", id: "new" });
      expect(apis.calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "POST", "POST"]);
      expect(JSON.parse(apis.calls[1]?.body ?? "null")).toEqual({
        dsn: "https://k@o1.ingest.sentry.io/2",
        logStreamType: "sentry",
        tags: { runtime: "convex" },
      });
      expect((yield* TestConsole.logLines).join("\n")).toContain(
        "Convex exception reporting to Sentry (created)",
      );
    }),
  );

  it.effect("without SENTRY_DSN it stops before changing anything when exceptions are off", () =>
    Effect.gen(function* () {
      const apis = fakeApis([]);

      const result = yield* Effect.result(run(apis));

      expect(Result.isFailure(result) && result.failure._tag).toBe("SentryDsnMissingError");
      expect(Result.isFailure(result) && result.failure.message).toContain("SENTRY_DSN");
      expect(apis.calls.map((call) => call.method)).toEqual(["GET"]);
    }),
  );

  it.effect("fails with what the API said when it refuses", () =>
    Effect.gen(function* () {
      const apis = fakeApis([SENTRY], new Response("forbidden", { status: 403 }));

      const result = yield* Effect.result(run(apis));

      expect(Result.isFailure(result) && result.failure.message).toMatch(
        /^POST https:\/\/api\.vercel\.com\/v10\/projects\/prj_test\/env.* answered 403: forbidden$/,
      );
    }),
  );

  it.effect("says so when a refusal comes without an explanation", () =>
    Effect.gen(function* () {
      const apis = fakeApis([SENTRY], new Response("", { status: 500 }));

      const result = yield* Effect.result(run(apis));

      expect(Result.isFailure(result) && result.failure.message).toMatch(
        /answered 500: no explanation$/,
      );
    }),
  );
});
