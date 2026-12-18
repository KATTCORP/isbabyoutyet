import { Config, Console, Effect, Option, Redacted, Schema } from "effect";
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";

/**
 * Points a Convex deployment's webhook log stream at the web app's
 * forwarding endpoint (`handleConvexLogStream` in `@workspace/sentry`), and
 * stores the stream's signing secret on Vercel for the endpoint to check.
 *
 * Convex makes the secret when it creates the stream (it can't be chosen)
 * and answers it on every listing, so running this again finds the same
 * stream and the same secret. The stream is found by its URL, so a webhook
 * stream some other tool made is never re-pointed.
 *
 * Deployment API: https://docs.convex.dev/deployment-api/create-integration
 */

const VERCEL_API = "https://api.vercel.com";

/** The Vercel variable the endpoint reads the secret from. */
export const LOG_STREAM_SECRET_VARIABLE = "CONVEX_LOG_STREAM_SECRET";

/**
 * Console lines only. Function failures reach Sentry through Convex's own
 * exception integration, and usage or audit events aren't logs. Convex
 * sends a new stream's `verification` event whatever it subscribes to, and
 * refuses `verification` as a topic (`InvalidLogTopic`).
 */
export const LOG_STREAM_TOPICS = ["console"] as const;

const secret = (name: string) => Config.schema(Schema.Redacted(Schema.NonEmptyString), name);

const LogStreamConfig = Config.all({
  deployKey: secret("CONVEX_DEPLOY_KEY"),
  sentryDsn: Config.option(Config.NonEmptyString("SENTRY_DSN")),
  vercelProjectId: Config.NonEmptyString("VERCEL_PROJECT_ID"),
  vercelTeamId: Config.NonEmptyString("VERCEL_TEAM_ID"),
  vercelToken: secret("VERCEL_TOKEN"),
});

/** One of the deployment's integrations, as listed (only the fields this reads). */
const ListedIntegration = Schema.Struct({
  dsn: Schema.optionalKey(Schema.String),
  format: Schema.optionalKey(Schema.String),
  hmacSecret: Schema.optionalKey(Schema.String),
  id: Schema.String,
  logStreamType: Schema.String,
  status: Schema.optionalKey(Schema.Struct({ type: Schema.String })),
  topics: Schema.optionalKey(Schema.NullOr(Schema.Array(Schema.String))),
  url: Schema.optionalKey(Schema.String),
});

const CreatedWebhook = Schema.Struct({ hmacSecret: Schema.NonEmptyString, id: Schema.String });

/** The deployment API or Vercel answered with an error. */
export class LogStreamApiError extends Schema.TaggedError<LogStreamApiError>()(
  "LogStreamApiError",
  { reason: Schema.String, request: Schema.String, status: Schema.Number },
) {
  override get message() {
    return `${this.request} answered ${this.status}: ${this.reason}`;
  }
}

/** The stream exists but its listing has no secret to store. */
export class LogStreamSecretMissingError extends Schema.TaggedError<LogStreamSecretMissingError>()(
  "LogStreamSecretMissingError",
  { id: Schema.String },
) {
  override get message() {
    return `Webhook log stream ${this.id} was listed without its hmacSecret`;
  }
}

/** Fails a non-2xx answer with what the API said (its body, cut short). */
const refuseUnlessOk = Effect.fnUntraced(function* (
  response: HttpClientResponse.HttpClientResponse,
) {
  if (response.status >= 200 && response.status < 300) {
    return response;
  }
  const text = yield* response.text;
  return yield* new LogStreamApiError({
    reason: text.slice(0, 500) || "no explanation",
    request: `${response.request.method} ${response.request.url}`,
    status: response.status,
  });
});

/** A client that sends `authorization` with every request and fails on non-2xx. */
const authorisedClient = Effect.fn("authorisedClient")(function* (authorization: string) {
  const client = yield* HttpClient.HttpClient;
  return client.pipe(
    HttpClient.mapRequest(HttpClientRequest.setHeader("Authorization", authorization)),
    HttpClient.transformResponse(Effect.flatMap(refuseUnlessOk)),
  );
});

function sameTopics(topics: ReadonlyArray<string> | null | undefined) {
  return (
    topics !== null &&
    topics !== undefined &&
    topics.toSorted().join() === LOG_STREAM_TOPICS.toSorted().join()
  );
}

/** What the stream is created or updated with (JSON: one array of events per request). */
type WebhookSettings = {
  readonly format: "json";
  readonly logStreamType: "webhook";
  readonly topics: typeof LOG_STREAM_TOPICS;
  readonly url: string;
};

/** The tags Convex adds to every exception it reports, as the web app's own events have `runtime`. */
const SENTRY_TAGS = { runtime: "convex" } as const satisfies Record<string, string>;

/**
 * Convex's own exception reporting is off, or Convex marked it failed, and
 * `SENTRY_DSN` wasn't given to turn it on again.
 */
export class SentryDsnMissingError extends Schema.TaggedError<SentryDsnMissingError>()(
  "SentryDsnMissingError",
  { problem: Schema.Literals(["failed", "missing"]) },
) {
  override get message() {
    const state =
      this.problem === "missing"
        ? "reports no exceptions to Sentry"
        : "has a failed Sentry integration";
    return `The deployment ${state}: set SENTRY_DSN (the web app's VITE_SENTRY_DSN) to turn it on`;
  }
}

/** What `setupConvexLogStream` had to do to the stream. */
export type LogStreamChange = "created" | "unchanged" | "updated";

/** The stream, and what had to change. */
export type EnsuredLogStream = { readonly change: LogStreamChange; readonly id: string };

type EnsuredWithSecret = EnsuredLogStream & { readonly secret: Redacted.Redacted<string> };

/** The deployment API's integrations, with a client authorised by the deploy key. */
const deploymentIntegrations = Effect.fn("deploymentIntegrations")(function* (opts: {
  deployKey: Redacted.Redacted<string>;
  deploymentUrl: string;
}) {
  const client = yield* authorisedClient(`Convex ${Redacted.value(opts.deployKey)}`);
  const integrations = new URL("/api/v1/integrations", opts.deploymentUrl).toString();
  const listed = yield* HttpClientResponse.schemaBodyJson(Schema.Array(ListedIntegration))(
    yield* client.get(integrations),
  );
  return { client, integrations, listed };
});

/**
 * Convex's Sentry integration, which reports every failing function:
 * created with `SENTRY_DSN` and the tag `runtime: convex` when there is
 * none; updated when Convex marked it `failed`, or when it is `active` and
 * lists a DSN other than `SENTRY_DSN`; otherwise left as it is. One someone
 * paused, or that is still `pending`, is never touched, and without
 * `SENTRY_DSN` (or when Convex doesn't list its DSN) there is nothing to
 * compare it with.
 */
const ensureSentryExceptions = Effect.fn("ensureSentryExceptions")(function* (opts: {
  deployKey: Redacted.Redacted<string>;
  deploymentUrl: string;
  sentryDsn: Option.Option<string>;
}) {
  const { client, integrations, listed } = yield* deploymentIntegrations(opts);
  const existing = listed.find((integration) => integration.logStreamType === "sentry");
  const failed = existing?.status?.type === "failed";
  const otherDsn =
    existing?.status?.type === "active" &&
    existing.dsn !== undefined &&
    Option.isSome(opts.sentryDsn) &&
    existing.dsn !== opts.sentryDsn.value;
  if (existing !== undefined && !failed && !otherDsn) {
    const unchanged: LogStreamChange = "unchanged";
    return unchanged;
  }
  if (Option.isNone(opts.sentryDsn)) {
    return yield* new SentryDsnMissingError({
      problem: existing === undefined ? "missing" : "failed",
    });
  }
  const settings = HttpClientRequest.bodyJsonUnsafe({
    dsn: opts.sentryDsn.value,
    logStreamType: "sentry",
    tags: SENTRY_TAGS,
  });
  if (existing === undefined) {
    yield* client.execute(HttpClientRequest.post(integrations).pipe(settings));
    const created: LogStreamChange = "created";
    return created;
  }
  // Also restarts an integration Convex marked failed.
  yield* client.execute(HttpClientRequest.patch(`${integrations}/${existing.id}`).pipe(settings));
  const updated: LogStreamChange = "updated";
  return updated;
});

/** Whether `url` is the endpoint's path on any host (the web app moved to another domain). */
function samePath(url: string | undefined, endpoint: string) {
  return (
    url !== undefined && URL.canParse(url) && new URL(url).pathname === new URL(endpoint).pathname
  );
}

/** The deployment's webhook stream, created or brought in line with `endpoint`. */
const ensureLogStream = Effect.fn("ensureLogStream")(function* (opts: {
  deployKey: Redacted.Redacted<string>;
  deploymentUrl: string;
  endpoint: string;
}) {
  const { client, integrations, listed } = yield* deploymentIntegrations(opts);
  const settings: WebhookSettings = {
    format: "json",
    logStreamType: "webhook",
    topics: LOG_STREAM_TOPICS,
    url: opts.endpoint,
  };
  // This app's stream: the one at `endpoint`, else one at its path on another host.
  const webhooks = listed.filter((integration) => integration.logStreamType === "webhook");
  const existing =
    webhooks.find((webhook) => webhook.url === opts.endpoint) ??
    webhooks.find((webhook) => samePath(webhook.url, opts.endpoint));
  if (existing === undefined) {
    const response = yield* client.execute(
      HttpClientRequest.post(integrations).pipe(HttpClientRequest.bodyJsonUnsafe(settings)),
    );
    const created = yield* HttpClientResponse.schemaBodyJson(CreatedWebhook)(response);
    const ensured: EnsuredWithSecret = {
      change: "created",
      id: created.id,
      secret: Redacted.make(created.hmacSecret),
    };
    return ensured;
  }
  if (existing.hmacSecret === undefined || existing.hmacSecret.length === 0) {
    return yield* new LogStreamSecretMissingError({ id: existing.id });
  }
  const secretValue = Redacted.make(existing.hmacSecret);
  if (
    existing.url === opts.endpoint &&
    existing.format === settings.format &&
    sameTopics(existing.topics) &&
    existing.status?.type === "active"
  ) {
    const ensured: EnsuredWithSecret = {
      change: "unchanged",
      id: existing.id,
      secret: secretValue,
    };
    return ensured;
  }
  // Also restarts a stream Convex marked failed (say, while the endpoint had no secret yet).
  yield* client.execute(
    HttpClientRequest.patch(`${integrations}/${existing.id}`).pipe(
      HttpClientRequest.bodyJsonUnsafe(settings),
    ),
  );
  const ensured: EnsuredWithSecret = { change: "updated", id: existing.id, secret: secretValue };
  return ensured;
});

/** Upserts the secret as a Sensitive variable of the Vercel project, for `target` only. */
const storeOnVercel = Effect.fn("storeOnVercel")(function* (opts: {
  config: Config.Success<typeof LogStreamConfig>;
  secret: Redacted.Redacted<string>;
  target: string;
}) {
  const client = yield* authorisedClient(`Bearer ${Redacted.value(opts.config.vercelToken)}`);
  yield* client.execute(
    HttpClientRequest.post(`${VERCEL_API}/v10/projects/${opts.config.vercelProjectId}/env`, {
      urlParams: { teamId: opts.config.vercelTeamId, upsert: "true" },
    }).pipe(
      HttpClientRequest.bodyJsonUnsafe({
        comment: "Signing secret of the Convex webhook log stream (pnpm setup:log-stream)",
        key: LOG_STREAM_SECRET_VARIABLE,
        target: [opts.target],
        type: "sensitive",
        value: Redacted.value(opts.secret),
      }),
    ),
  );
});

/**
 * Makes sure the deployment at `deploymentUrl` (the one `CONVEX_DEPLOY_KEY`
 * is for) reports its exceptions to Sentry (created with `SENTRY_DSN` when
 * it doesn't yet), streams its console lines to `endpoint`, and stores the stream's
 * secret as `CONVEX_LOG_STREAM_SECRET` for Vercel's `target`. Nothing
 * secret is printed. Needs `CONVEX_DEPLOY_KEY`, `VERCEL_TOKEN`,
 * `VERCEL_TEAM_ID` and `VERCEL_PROJECT_ID`.
 */
export const setupConvexLogStream = Effect.fn("setupConvexLogStream")(function* (opts: {
  deploymentUrl: string;
  endpoint: string;
  target: "preview" | "production";
}) {
  const config = yield* LogStreamConfig;
  const exceptions = yield* ensureSentryExceptions({
    deployKey: config.deployKey,
    deploymentUrl: opts.deploymentUrl,
    sentryDsn: config.sentryDsn,
  });
  yield* Console.log(`Convex exception reporting to Sentry (${exceptions})`);
  const stream = yield* ensureLogStream({
    deployKey: config.deployKey,
    deploymentUrl: opts.deploymentUrl,
    endpoint: opts.endpoint,
  });
  yield* Console.log(`Convex webhook log stream ${stream.id} (${stream.change}): ${opts.endpoint}`);
  yield* storeOnVercel({ config, secret: stream.secret, target: opts.target });
  yield* Console.log(
    `Stored its secret as ${LOG_STREAM_SECRET_VARIABLE} (Sensitive) for Vercel ${opts.target}. Redeploy ${opts.target} so the endpoint reads it, then run this again: it restarts the stream if Convex gave up on it meanwhile.`,
  );
  const ensured: EnsuredLogStream = { change: stream.change, id: stream.id };
  return ensured;
});
