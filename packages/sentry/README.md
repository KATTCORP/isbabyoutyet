# `@workspace/sentry`

One Sentry setup for the web apps in this monorepo. Projects live in the
`trpclabs` org and are named `personal-<app>`, for example `personal-isbabyoutyet`
and `personal-sous-vide-guide`. `personalProjectSlug` in `src/project.ts` is
that rule.

The TanStack Start SDK (`@sentry/tanstackstart-react`) reports errors and
traces. Production source maps upload when `SENTRY_AUTH_TOKEN` is set.
Events are tagged with `VERCEL_ENV` (`production` or `preview`) in the browser
and on the server, so preview deploys don't count as production. On
Cloudflare the app's `alchemy.run.ts` sets `VITE_SENTRY_ENVIRONMENT` and
`VITE_SENTRY_RELEASE` instead.

`./server` has two versions with the same exports. Node (Vercel) gets
`src/server.ts`, the Node SDK. Cloudflare Workers get `src/server.workerd.ts`
through the `workerd` export condition, because the Node SDK can't start there:
it sets a timer while the module loads. That version starts
`@sentry/cloudflare` inside each request and sends what it collected in
`waitUntil`, after the answer. The app's own code is the same on both.

Web and Convex share that one project. Convex reports uncaught function errors
through its own Sentry integration (per deployment: Settings → Integrations →
Sentry, or the deployment API), tagged `runtime: "convex"`. This package does
not capture them. Convex's ordinary log lines reach Sentry Logs through the
web app ([Convex logs](#convex-logs)).

Browsers send errors and traces, never their `console`.

## Wire a new TanStack Start app

1. Create a Sentry project named `personal-<directory>` (the directory under
   `projects/`).
2. Set `VITE_SENTRY_DSN` to that project's DSN on the web host. Set
   `SENTRY_AUTH_TOKEN` on the web host so production builds upload source maps.
   Leave them unset locally and the SDK stays off.
3. Copy `src/client.tsx`, `src/instrument.client.ts`, `src/instrument.server.ts`,
   and `src/start.ts` from an existing app. They are the same for every app
   but for its `redact`.
4. In `src/server.ts`, import `./instrument.server` first and pass the fetch
   handler to `wrapFetchWithSentry`. `initBrowserSentry` and
   `initServerSentry` both require `redact`
   ([below](#keeping-a-secret-out-of-sentry)): at least `redactPersonalData`
   (Sous Vide Guide), or an app's own function that adds its secrets
   (Strong by Sofie). `initServerSentry` also takes `consoleLogs`: `true`
   sends the server's `console` output to Sentry Logs, `false` leaves it in
   the host's own log.
5. In `src/router.tsx`, call `addRouterTracing(router)` and set
   `defaultOnCatch: reportRouterError`. An error the app catches itself (a
   form's unexpected submit error) goes to `captureError(cause)`.
6. Spread `sentryVitePlugins({ appName })` last in the Vite plugin list.
   `appName` is the directory name, without the `personal-` prefix.

With `SENTRY_AUTH_TOKEN` set, Sentry's plugin wraps the app's `src/server.ts`
with an import of the SDK. The apps depend on this package and not on the SDK,
so `sentryVitePlugins` resolves that import from here. A build without the
token never takes that path: to check a change to the server entry or to this
package, build once with any value, for example
`SENTRY_AUTH_TOKEN=x pnpm --filter @isbabyoutyet/web build`. The upload then
fails with a 401, which does not fail the build.

## Noise that is dropped

Some errors and log lines come from code that isn't ours, so they are never
sent:

- Browser errors (`ignoreErrors` in `initBrowserSentry`): Snapchat's in-app
  browser (`Can't find variable: SCDynimacBridge`, its spelling) and a Safari
  extension (`Invalid call to runtime.sendMessage(). Tab not found.`).
- Server logs (`beforeSendLog` in `serverInitOptions`): lines that begin
  with `(node:<pid>) ExperimentalWarning: `, which the Vercel runtime sets
  off. Node's other warnings, such as deprecations, are sent.

Anchor a new pattern and keep it tight, so a similar error of ours still
gets through, and test both.

## Keeping a secret out of Sentry

`redact`, which both `init` functions require, runs over every string that
leaves for Sentry, object keys included. `redactIntegration` does it in one
place, on each envelope right before the transport gets it, so it covers
errors, spans, logs, metrics and sessions alike. Event processors and
`beforeSendTransaction` are not enough: the SDK streams spans on their own,
past both. `beforeSendSpan` isn't either: a segment renamed after its child
ended gets its new name on the child later.

- Events are redacted once more before that, while an error's `cause` or a
  `Map` in them is still whole, and logs in `beforeSendLog`.
- The transaction name is redacted in the trace context too, which goes in
  envelope headers, `baggage` headers and the page's `<head>`.
- Route parameters (`params.token`, `url.path.parameter.token`) always
  become `[parameter]`: they are the bare value, which no `redact` can tell
  is a secret.
- The `alt`, `title` and `aria-label` in an element's selector (web vitals,
  clicks) are always cut out: they can hold a name.
- A string `redact` throws on becomes `[redaction failed]`. It is never sent
  as it was, and the span or event still is.

Not covered: attachments and Session Replay (no app uses them; a replay
doesn't pass this way), other text without a pattern (a name in a
`console` line or an error message), and Convex's own error reports
([below](#thrown-errors-must-never-carry-personal-data)).

Numbers, booleans, Sentry's IDs and the shape are left as they are, and
no regex ever runs over an event as JSON, so no replacement can make
Sentry drop it (a newline before an email address once turned into
`\[email]`: invalid JSON, and a lost event). An `Error` is copied as its
name, message, stack and fields, a `Map` as its entries, a `Set` as its
values, a `BigInt` as `"12n"`; two keys that redact alike stay two
(`[email]`, `[email] (2)`); a part that can't be copied (a getter that
throws, a `toJSON` that never ends, a revoked proxy) becomes
`"[unserializable]"` instead of the whole event being lost; and past 20,000
values or 2 million characters in one event or span the rest is
`"[truncated]"`. A cycle is `"[Circular]"` however it was reached, so
copying takes time linear in the copy.

An app whose URLs carry a secret (Strong by Sofie's `/booking/<token>`) or
a name (Is Baby Out Yet?'s `/baby/<publicId>`, which becomes
`/baby/:publicId`) gives a function that replaces it with plain text. A
secret in a query needs a pattern that also matches first in a text without
`?`: a span's `url.query` has none. Within one envelope `redact` runs once
per distinct text, so its answer must depend on the text alone.

`redactPersonalData` (from `./personal-data`) cuts out what no app sends:

- Email addresses, international ones (`åsa@bröd.se`) and URL-encoded ones
  (`anna%40x.se`, `anna%2540x.se`) too; not a DSN's key, nor `logo@2x.png`.
- Web Push endpoints (only the push service is kept).
- Swedish personnummer and samordningsnummer, ten or twelve digits with
  a dash (any kind), `+`, a space (a no-break one too) or nothing before
  the last four, fullwidth digits included: `YYMMDD-NNNN`,
  `YYYYMMDD NNNN`, `YYYYMMDDNNNN`, `pnr:YYMMDDNNNN`. The date must be one
  (day plus 60 in a samordningsnummer) and the check digit right, which is
  what tells one from a Unix time, an order number, a phone number or a
  date and a time (`261218-1430`); and it must stand on its own, not inside
  a word, a UUID or `backup-20261218-1430.json`.
- The one-time keys of password-reset and verification links and OAuth
  redirects (`?token=`, `?code=`, `access_token`, `id_token`, `#token=`,
  `/reset-password/<token>`), URL-encoded once or twice too.
- Secrets of a known shape: Resend API keys (`re_<id>_<secret>`), webhook
  secrets (`whsec_…`), JWTs, the credentials after `Bearer`,
  `Authorization: Token` or `Basic` (base64, so not "Basic plan"), and
  the value given to a name whose last word is a secret's
  (`VAPID_PRIVATE_KEY=…`, `BETTER_AUTH_SECRET: 'a b'`, `"apiKey":"…"`,
  `TOKEN=…`, `x-api-key: …`, `{\"password\":\"…\"}`, an object
  `apiKey: { … }` or a quoted PEM across lines; not `MAX_TOKENS: 1000`,
  nor a flag such as `hasPassword: true`).

Every pattern runs in time linear in the text, and a test holds each to
that on 100 KB of its worst input.

A match may start right after a literal `\n`, `\r` or `\t`, as Convex
writes a newline inside a logged string. An app's `redact` adds its own
secrets and calls it last.

### Thrown errors must never carry personal data

Convex reports a failing function to Sentry through its own exception
integration, straight from Convex: none of this redaction runs on it. So
a Convex function's error message (and any `ConvexError` data) must never
carry an email address, a name, a personnummer, a public ID made from a
name, or a token: throw a generic message, and log the detail (without
the personal data) with `console.warn`, whose line goes through the log
stream's `redact` (`throw new Error("No account with that email")`, not
`` `No account with ${email}` ``). Sentry's server-side data scrubbing
(Settings → Security & Privacy) is configured on each project as a
backstop, not as the line of defence.

## Convex logs

Sentry takes only exceptions from Convex, so a Convex deployment's
`console` lines come through a webhook log stream to a route of the web
app, which `./convex-log-stream` serves:

```ts
// src/routes/api/logs/convex.ts
export const Route = createFileRoute("/api/logs/convex")({
  server: {
    handlers: {
      ANY: async (opts) =>
        await handleConvexLogStream(opts.request, {
          redact: redactSecrets,
          secret: process.env.CONVEX_LOG_STREAM_SECRET,
          sink: sentryLogSink,
        }),
    },
  },
});
```

`handleConvexLogStream` answers `405` to anything but `POST`, `503` without
a secret, `413` for a body over `maxBodyBytes` (1 MiB by default; checked
against `content-length` and again while it reads, before the signature;
refusals are one `convex.log_stream_batch_too_large` warning a minute in
Sentry Logs, with their count in `log_stream.refusals`: anyone can cause
them, so they're throttled, and they aren't tagged `runtime: convex`), and `401` unless `x-webhook-signature` is `sha256=` and the HMAC-SHA256 of
the body under the secret (compared in constant time). It reads a JSON
array or JSON lines (`400` for neither). It sends each `console` event to `sink`, its
text through `redact`. `LOG` and `INFO` become `info`, `DEBUG` `debug`,
`WARN` `warn`, `ERROR` `error`.

To keep Sentry Logs (and the bill) to what matters, lines quieter than
`minLevel` (`info` by default, so `DEBUG` lines) are dropped, and a line
that repeats an earlier one in the same batch (same level, function and
redacted text) is sent once, with `convex.repeats` set to how many there
were, `convex.request_ids` listing the first ten requests, and the longest
`convex.delay_ms` of them. Strong by Sofie's Resend webhook logs its refusals
(`email.webhook_refused`) at most once a minute per problem, with their
count (`refusals`).

The first string argument loses its quotes (`'booking.failed' { … }` →
`booking.failed { … }`), and when it is a dotted event name it is also the
`convex.event` attribute. Attributes: `runtime: "convex"`,
`convex.function`, `convex.function_type`, `convex.function_runtime`,
`convex.request_id`, `convex.deployment`, `convex.deployment_type`,
`convex.log_level`, `convex.timestamp` (when Convex logged it; Sentry's own
timestamp is when it arrived), and `convex.is_truncated` /
`convex.system_code` / `convex.repeats` / `convex.request_ids` when set. A
line that arrives more than five minutes after Convex logged it (a backlog
Convex retried, or a signed batch sent again) is forwarded all the same,
with `convex.delay_ms`. The `verification` event
Convex sends to a new stream is logged as `convex.log_stream_verified`;
anything else (`function_execution`, `audit_log`, usage) is dropped. The
answer counts what happened: `{ belowLevel, forwarded, ignored, late,
repeats }`. `sentryLogSink` is `Sentry.logger`, which batches;
`wrapFetchWithSentry` flushes before the function ends, and the app's
`beforeSendLog` redaction runs on these lines too.

The stream itself is made by `setupConvexLogStream` in
[`@workspace/convex-cli`](../convex-cli/README.md#log-stream-to-sentry),
which stores Convex's secret on Vercel. Log streams need the Convex Pro plan.

## Source-map upload fails with `400 Bad Request`

`[sentry-vite-plugin] … Failed to create release: 400 Bad Request` (and then
`API request failed: 400` for the upload) doesn't fail the build, but the
release has no source maps. The usual cause is that the project the plugin
names, `personal-<app>` in `trpclabs`, isn't one the token can see under
that slug: check the project's slug in Sentry (Settings → Projects), and
that `SENTRY_AUTH_TOKEN` is an organization auth token of `trpclabs`
(Settings → Developer Settings → Organization Tokens, which carry
`project:releases` and `org:read`). A wrong or revoked token answers `401`
instead.
