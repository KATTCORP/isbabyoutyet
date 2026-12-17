#!/usr/bin/env tsx
/**
 * `pnpm setup:resend-webhook --target production|preview --site-url <url>`:
 * points Resend's webhook for one Vercel target at a Convex deployment and
 * stores its signing secret where `configure:vercel` picks it up. Safe to
 * run again; run it again to point the preview webhook at another backend.
 *
 * 1. The endpoint is `<site-url>/resend/webhook?target=<target>`, where
 *    `<site-url>` is the deployment's HTTP actions URL (`https://<name>.convex.site`,
 *    the dashboard's Settings → URL & Deploy Key). The query names the
 *    target (the backend ignores it), so this finds its own webhook again
 *    whichever deployment it points at.
 * 2. Resend (`RESEND_ADMIN_API_KEY`, a full-access key; the sending key
 *    can't manage webhooks): the target's webhook is created, or updated
 *    when its URL, events or status differ, or left alone. It subscribes to
 *    every event `src/emailDeliveries.ts` records.
 * 3. Vercel (`VERCEL_TOKEN`, `VERCEL_TEAM_ID`, `VERCEL_PROJECT_ID`): its
 *    signing secret is upserted as `RESEND_WEBHOOK_SECRET`, Sensitive, for
 *    that target only. The next deploy's `configure:vercel` copies it to the
 *    Convex deployment.
 *
 * Resend's webhooks are per account: each receives every email's events,
 * and the endpoint ignores ids it didn't send. Nothing secret is printed.
 */
import path from "node:path";
import { NodeRuntime, NodeServices } from "@effect/platform-node";
import { Config, Console, Effect, Layer, Redacted, Schema } from "effect";
import { Command, Flag } from "effect/cli";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import { RESEND_WEBHOOK_EVENTS } from "../src/emailDeliveries";

const RESEND_API = "https://api.resend.com";
const VERCEL_API = "https://api.vercel.com";

/** The path `convex/http.ts` routes to `resendWebhook.ts`. */
const WEBHOOK_PATH = "/resend/webhook";

export type WebhookTarget = "preview" | "production";

const secret = (name: string) => Config.schema(Schema.Redacted(Schema.NonEmptyString), name);

const SetupConfig = Config.all({
  resendApiKey: secret("RESEND_ADMIN_API_KEY"),
  vercelProjectId: Config.NonEmptyString("VERCEL_PROJECT_ID"),
  vercelTeamId: Config.NonEmptyString("VERCEL_TEAM_ID"),
  vercelToken: secret("VERCEL_TOKEN"),
});

/**
 * The URL Resend posts to for `target`: the deployment's webhook path, with
 * the target in the query to find it by.
 *
 * @internal Exported for tests.
 */
export function webhookEndpoint(opts: { siteUrl: string; target: WebhookTarget }) {
  const url = new URL(WEBHOOK_PATH, opts.siteUrl);
  url.searchParams.set("target", opts.target);
  return url.toString();
}

function isTargetsWebhook(endpoint: string, target: WebhookTarget) {
  try {
    const url = new URL(endpoint);
    return url.pathname === WEBHOOK_PATH && url.searchParams.get("target") === target;
  } catch {
    return false;
  }
}

const ListedWebhook = Schema.Struct({
  endpoint: Schema.String,
  events: Schema.Array(Schema.String),
  id: Schema.String,
  status: Schema.String,
});

const WebhookList = Schema.Struct({
  data: Schema.Array(ListedWebhook),
  has_more: Schema.Boolean,
});

const WebhookId = Schema.Struct({ id: Schema.String });

const WebhookWithSecret = Schema.Struct({ signing_secret: Schema.NonEmptyString });

/**
 * Resend or Vercel answered a request with an error, e.g. Resend's
 * "You have reached the webhook endpoint limit of your plan".
 *
 * @internal Exported for tests.
 */
export class ApiRefusedError extends Schema.TaggedError<ApiRefusedError>()("ApiRefusedError", {
  reason: Schema.String,
  request: Schema.String,
  status: Schema.Number,
}) {
  override get message() {
    return `${this.request} answered ${this.status}: ${this.reason}`;
  }
}

/** Both APIs' error bodies carry a `message` (Vercel's inside `error`). */
const ErrorBody = Schema.Struct({
  error: Schema.optionalKey(Schema.Struct({ message: Schema.String })),
  message: Schema.optionalKey(Schema.String),
});

/** Fails a non-2xx answer with what the API said. */
const refuseUnlessOk = Effect.fnUntraced(function* (
  response: HttpClientResponse.HttpClientResponse,
) {
  if (response.status >= 200 && response.status < 300) {
    return response;
  }
  const body = yield* HttpClientResponse.schemaBodyJson(ErrorBody)(response).pipe(
    Effect.orElseSucceed(() => null),
  );
  return yield* new ApiRefusedError({
    reason: body?.message ?? body?.error?.message ?? "no explanation",
    request: `${response.request.method} ${response.request.url}`,
    status: response.status,
  });
});

/** An API authorised with `token`; a non-2xx answer fails with {@link ApiRefusedError}. */
const authorisedClient = Effect.fn("authorisedClient")(function* (
  token: Redacted.Redacted<string>,
) {
  const client = yield* HttpClient.HttpClient;
  return client.pipe(
    HttpClient.mapRequest(HttpClientRequest.bearerToken(Redacted.value(token))),
    HttpClient.transformResponse(Effect.flatMap(refuseUnlessOk)),
  );
});

/** Every webhook of the Resend account, a page of 100 at a time. */
const listWebhooks = Effect.fn("listWebhooks")(function* (apiKey: Redacted.Redacted<string>) {
  const client = yield* authorisedClient(apiKey);
  const all: Array<typeof ListedWebhook.Type> = [];
  let after: string | null = null;
  for (;;) {
    const params: Record<string, string> =
      after === null ? { limit: "100" } : { after, limit: "100" };
    const response = yield* client.get(`${RESEND_API}/webhooks`, { urlParams: params });
    const page = yield* HttpClientResponse.schemaBodyJson(WebhookList)(response);
    all.push(...page.data);
    const last = page.data.at(-1);
    if (!page.has_more || last === undefined) {
      return all;
    }
    after = last.id;
  }
});

function sameEvents(a: ReadonlyArray<string>, b: ReadonlyArray<string>) {
  return a.length === b.length && a.toSorted().join() === b.toSorted().join();
}

/** What `ensureWebhook` did. */
export type WebhookChange = "created" | "unchanged" | "updated";

/** The target's webhook, and what `ensureWebhook` had to do to it. */
export type EnsuredWebhook = { readonly change: WebhookChange; readonly id: string };

/** What a webhook is created or updated with. */
type WebhookSettings = { readonly endpoint: string; readonly events: ReadonlyArray<string> };

/**
 * Makes sure `target`'s webhook posts every recorded event to `endpoint`,
 * enabled. Answers its id and what had to change.
 */
const ensureWebhook = Effect.fn("ensureWebhook")(function* (opts: {
  apiKey: Redacted.Redacted<string>;
  endpoint: string;
  target: WebhookTarget;
}) {
  const client = yield* authorisedClient(opts.apiKey);
  const existing = (yield* listWebhooks(opts.apiKey)).find((webhook) =>
    isTargetsWebhook(webhook.endpoint, opts.target),
  );
  const wanted: WebhookSettings = { endpoint: opts.endpoint, events: RESEND_WEBHOOK_EVENTS };
  if (existing === undefined) {
    const response = yield* client.execute(
      HttpClientRequest.post(`${RESEND_API}/webhooks`).pipe(
        HttpClientRequest.bodyJsonUnsafe(wanted),
      ),
    );
    const created = yield* HttpClientResponse.schemaBodyJson(WebhookId)(response);
    const ensured: EnsuredWebhook = { change: "created", id: created.id };
    return ensured;
  }
  if (
    existing.endpoint === opts.endpoint &&
    existing.status === "enabled" &&
    sameEvents(existing.events, RESEND_WEBHOOK_EVENTS)
  ) {
    const ensured: EnsuredWebhook = { change: "unchanged", id: existing.id };
    return ensured;
  }
  yield* client.execute(
    HttpClientRequest.patch(`${RESEND_API}/webhooks/${existing.id}`).pipe(
      HttpClientRequest.bodyJsonUnsafe({ ...wanted, status: "enabled" }),
    ),
  );
  const ensured: EnsuredWebhook = { change: "updated", id: existing.id };
  return ensured;
});

/** The webhook's signing secret (`whsec_…`), which only its own page answers. */
const signingSecret = Effect.fn("signingSecret")(function* (opts: {
  apiKey: Redacted.Redacted<string>;
  id: string;
}) {
  const client = yield* authorisedClient(opts.apiKey);
  const response = yield* client.get(`${RESEND_API}/webhooks/${opts.id}`);
  const webhook = yield* HttpClientResponse.schemaBodyJson(WebhookWithSecret)(response);
  return Redacted.make(webhook.signing_secret);
});

/** Upserts `RESEND_WEBHOOK_SECRET` as a Sensitive variable of the Vercel project, for `target` only. */
const storeOnVercel = Effect.fn("storeOnVercel")(function* (opts: {
  config: Config.Success<typeof SetupConfig>;
  secret: Redacted.Redacted<string>;
  target: WebhookTarget;
}) {
  const client = yield* authorisedClient(opts.config.vercelToken);
  yield* client.execute(
    HttpClientRequest.post(`${VERCEL_API}/v10/projects/${opts.config.vercelProjectId}/env`, {
      urlParams: { teamId: opts.config.vercelTeamId, upsert: "true" },
    }).pipe(
      HttpClientRequest.bodyJsonUnsafe({
        comment: "Signing secret of the Resend webhook (backend/scripts/setupResendWebhook.ts)",
        key: "RESEND_WEBHOOK_SECRET",
        target: [opts.target],
        type: "sensitive",
        value: Redacted.value(opts.secret),
      }),
    ),
  );
});

/** The whole setup for one target. */
export const setupResendWebhook = Effect.fn("setupResendWebhook")(function* (opts: {
  siteUrl: string;
  target: WebhookTarget;
}) {
  const config = yield* SetupConfig;
  const endpoint = webhookEndpoint(opts);
  const webhook = yield* ensureWebhook({
    apiKey: config.resendApiKey,
    endpoint,
    target: opts.target,
  });
  yield* Console.log(
    `Resend webhook ${webhook.id} for ${opts.target} (${webhook.change}): ${endpoint}`,
  );
  const secretValue = yield* signingSecret({ apiKey: config.resendApiKey, id: webhook.id });
  yield* storeOnVercel({ config, secret: secretValue, target: opts.target });
  yield* Console.log(
    `Stored its signing secret as RESEND_WEBHOOK_SECRET (Sensitive) for Vercel ${opts.target}. The next ${opts.target} deploy's configure:vercel sets it on Convex.`,
  );
  return webhook;
});

const isCli = process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename;
if (isCli) {
  Command.make(
    "setup-resend-webhook",
    {
      siteUrl: Flag.String("site-url").pipe(
        Flag.withDescription(
          "The Convex deployment's HTTP actions URL, https://<name>.convex.site",
        ),
      ),
      target: Flag.Literals("target", ["production", "preview"]).pipe(
        Flag.withDescription("The Vercel target whose webhook and secret to set up"),
      ),
    },
    (flags) => setupResendWebhook(flags),
  ).pipe(
    Command.run({ version: "0.0.0" }),
    Effect.provide(Layer.mergeAll(FetchHttpClient.layer, NodeServices.layer)),
    NodeRuntime.runMain,
  );
}
