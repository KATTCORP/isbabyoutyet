// @vitest-environment node
import { describe, expect, it } from "@effect/vitest";
import { ConfigProvider, Effect, Layer, Predicate, Result } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import type { HttpClientRequest } from "effect/http";
import { TestConsole } from "effect/testing";
import { RESEND_WEBHOOK_EVENTS } from "../src/emailDeliveries";
import { setupResendWebhook, webhookEndpoint } from "./setupResendWebhook";

const SIGNING_SECRET = "whsec_c2lnbmluZyBzZWNyZXQ=";
const SITE_URL = "https://example-name-123.convex.site";
const ENV = {
  RESEND_ADMIN_API_KEY: "re_full_access_test",
  VERCEL_PROJECT_ID: "prj_test",
  VERCEL_TEAM_ID: "team_test",
  VERCEL_TOKEN: "vercel-token-test",
} satisfies Record<string, string>;

type Webhook = { endpoint: string; events: Array<string>; id: string; status: string };

/** What the fake APIs were asked: method, URL and JSON body. */
type Call = { body: string | null; method: string; url: string };

/** The JSON text a request sent (the script only ever sends JSON), or `null` for none. */
function bodyOf(request: HttpClientRequest.HttpClientRequest) {
  return Predicate.isTagged(request.body, "Uint8Array")
    ? new TextDecoder().decode(request.body.body)
    : null;
}

/** The `n`-th call's JSON body, parsed. */
function sentJson(calls: ReadonlyArray<Call>, n: number) {
  return JSON.parse(calls[n]?.body ?? "null");
}

type FakeApis = { calls: Array<Call>; layer: Layer.Layer<HttpClient.HttpClient> };

/** Resend with `webhooks` already there, and Vercel; both record every call. */
function fakeApis(
  webhooks: Array<Webhook>,
  replies: { create: Response } = {
    create: Response.json({ id: "wh_new", object: "webhook", signing_secret: SIGNING_SECRET }),
  },
): FakeApis {
  const calls: Array<Call> = [];
  const answer = (request: HttpClientRequest.HttpClientRequest) => {
    const url = new URL(request.url);
    if (url.hostname === "api.vercel.com") {
      return Response.json({ created: {}, failed: [] }, { status: 201 });
    }
    if (request.method === "GET" && url.pathname === "/webhooks") {
      return Response.json({ data: webhooks, has_more: false, object: "list" });
    }
    if (request.method === "POST" && url.pathname === "/webhooks") {
      return replies.create;
    }
    if (request.method === "PATCH") {
      return Response.json({ id: url.pathname.split("/").at(-1), object: "webhook" });
    }
    return Response.json({ id: "any", signing_secret: SIGNING_SECRET });
  };
  const layer = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) =>
      Effect.sync(() => {
        calls.push({
          body: bodyOf(request),
          method: request.method,
          url: request.url + (request.urlParams.params.length > 0 ? "?…" : ""),
        });
        return HttpClientResponse.fromWeb(request, answer(request));
      }),
    ),
  );
  return { calls, layer };
}

function run(opts: { apis: FakeApis; env?: Record<string, string> }) {
  return setupResendWebhook({ siteUrl: SITE_URL, target: "preview" }).pipe(
    Effect.provide(
      Layer.mergeAll(
        opts.apis.layer,
        ConfigProvider.layer(ConfigProvider.fromUnknown(opts.env ?? ENV)),
      ),
    ),
  );
}

const PREVIEW_ENDPOINT = `${SITE_URL}/resend/webhook?target=preview`;

describe("setupResendWebhook", () => {
  it("names the target in the endpoint's query", () => {
    expect(webhookEndpoint({ siteUrl: SITE_URL, target: "production" })).toBe(
      `${SITE_URL}/resend/webhook?target=production`,
    );
    expect(webhookEndpoint({ siteUrl: `${SITE_URL}/`, target: "preview" })).toBe(PREVIEW_ENDPOINT);
  });

  it.effect(
    "creates the target's webhook and stores its secret on Vercel for that target only",
    () =>
      Effect.gen(function* () {
        const apis = fakeApis([
          // Another target's webhook is left alone.
          {
            endpoint: `${SITE_URL}/resend/webhook?target=production`,
            events: [],
            id: "wh_prod",
            status: "enabled",
          },
        ]);

        const webhook = yield* run({ apis });

        expect(webhook).toEqual({ change: "created", id: "wh_new" });
        expect(apis.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
          "GET https://api.resend.com/webhooks?…",
          "POST https://api.resend.com/webhooks",
          "GET https://api.resend.com/webhooks/wh_new",
          "POST https://api.vercel.com/v10/projects/prj_test/env?…",
        ]);
        expect(sentJson(apis.calls, 1)).toEqual({
          endpoint: PREVIEW_ENDPOINT,
          events: RESEND_WEBHOOK_EVENTS,
        });
        expect(sentJson(apis.calls, 3)).toMatchObject({
          key: "RESEND_WEBHOOK_SECRET",
          target: ["preview"],
          type: "sensitive",
          value: SIGNING_SECRET,
        });
        // The secret goes to Vercel and nowhere else.
        const printed = (yield* TestConsole.logLines).join("\n");
        expect(printed).toContain("wh_new for preview (created)");
        expect(printed).not.toContain(SIGNING_SECRET);
      }),
  );

  it.effect("leaves a webhook that is already right as it is", () =>
    Effect.gen(function* () {
      const apis = fakeApis([
        {
          endpoint: PREVIEW_ENDPOINT,
          events: RESEND_WEBHOOK_EVENTS.toReversed(),
          id: "wh_preview",
          status: "enabled",
        },
      ]);

      expect(yield* run({ apis })).toEqual({ change: "unchanged", id: "wh_preview" });
      expect(apis.calls.map((call) => call.method)).toEqual(["GET", "GET", "POST"]);
    }),
  );

  it.effect("points the target's webhook at another backend, and turns it back on", () =>
    Effect.gen(function* () {
      const apis = fakeApis([
        {
          endpoint: "https://old-preview-1.convex.site/resend/webhook?target=preview",
          events: ["email.sent"],
          id: "wh_preview",
          status: "disabled",
        },
      ]);

      expect(yield* run({ apis })).toEqual({ change: "updated", id: "wh_preview" });
      expect(apis.calls[1]).toMatchObject({
        method: "PATCH",
        url: "https://api.resend.com/webhooks/wh_preview",
      });
      expect(sentJson(apis.calls, 1)).toEqual({
        endpoint: PREVIEW_ENDPOINT,
        events: RESEND_WEBHOOK_EVENTS,
        status: "enabled",
      });
    }),
  );

  it.effect("says why Resend refused, e.g. the plan's webhook limit", () =>
    Effect.gen(function* () {
      const apis = fakeApis([], {
        create: Response.json(
          {
            message:
              "You have reached the webhook endpoint limit of your plan. Upgrade to add more.",
            name: "validation_error",
            statusCode: 403,
          },
          { status: 403 },
        ),
      });

      const result = yield* Effect.result(run({ apis }));

      expect(Result.isFailure(result)).toBe(true);
      expect(String(Result.isFailure(result) ? result.failure : "")).toContain(
        "POST https://api.resend.com/webhooks answered 403: You have reached the webhook endpoint limit",
      );
      expect(apis.calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    }),
  );

  it.effect("fails before calling anything without the full-access key", () =>
    Effect.gen(function* () {
      const apis = fakeApis([]);
      const { RESEND_ADMIN_API_KEY: _missing, ...env } = ENV;

      const result = yield* Effect.result(run({ apis, env }));

      expect(Result.isFailure(result)).toBe(true);
      expect(apis.calls).toEqual([]);
    }),
  );
});
