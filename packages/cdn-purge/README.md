# `@workspace/cdn-purge`

Lets a backend drop tagged responses from a web app's Vercel CDN when its
data changes, **without a Vercel API token**. A Vercel function may purge
its own project's cache (`dangerouslyDeleteByTag` from `@vercel/functions`),
so the backend asks the web app to, and the web app does.

```text
backend mutation ──marks tags──► backend action ──POST /api/cache/purge──► web function ──► Vercel CDN
                                 (sendCdnPurge)    Bearer <derived token>   (handleCdnPurge)
```

**Auth.** Both sides already know one secret (Better Auth's
`BETTER_AUTH_SECRET`, which the deploy copies from Vercel to Convex). The
bearer token is `HMAC-SHA-256(key: <secret>, "<app>:cdn-purge:v2")` in hex
(`cdnPurgeToken`), so there is nothing to provision, the secret itself never
travels, and the app name keeps one secret from making the same token for
two apps. The route compares tokens in constant time. Changing the
derivation (as `v1` → `v2` did) refuses purges between the web app's
deploy and the backend's; both backends retry until the two agree.

| Export                                                  | Side    | What                                                                                                                                                                                                                                                   |
| ------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sendCdnPurge({ app, secret, siteUrl, tags }, fetch?)`  | backend | `POST <siteUrl>/api/cache/purge` with `{ "tags": [...] }`; throws `CdnPurgeError` (status and answer in the message) unless the web app purged. Follows no redirect (the token goes to `siteUrl` only) and waits ten seconds at most                   |
| `handleCdnPurge(request, { app, secret, deleteByTag })` | web     | The route: `401` for a wrong token, `400` for a body that isn't 1 to 16 tags Vercel takes (no comma, at most 256 bytes), `503` without a secret or without a purge API (`deleteByTag: null`), `200 { purged }` once purged. Always `private, no-store` |
| `cdnPurgeToken({ app, secret })`                        | both    | The bearer token                                                                                                                                                                                                                                       |
| `canPurgeOnVercel()`                                    | web     | Whether this request runs in a Vercel function with a purge API: pass `deleteByTag: null` when it doesn't                                                                                                                                              |
| `isLocalSiteUrl(url)`                                   | backend | `localhost` / `127.0.0.1`: no CDN to purge, so skip                                                                                                                                                                                                    |
| `CDN_PURGE_PATH`                                        | both    | `/api/cache/purge`                                                                                                                                                                                                                                     |

Web Crypto, `fetch` and `zod` only, so it runs in Convex's runtime and in a
Vercel function alike.

**`@vercel/functions` purges quietly do nothing outside a Vercel request
context**, so pass `deleteByTag: null` when there is none
(`canPurgeOnVercel()`, which reads the undocumented
`globalThis[Symbol.for("@vercel/request-context")]` that `@vercel/functions`
does; a test pins that the two agree): the backend then sees `503` instead
of a purge that didn't happen.

What a backend does around it (which tags, when, retries) is its own:
Strong by Sofie's coalesced queue is
[`projects/strongbysofie/backend/convex/cdnPurge.ts`](../../projects/strongbysofie/backend/convex/cdnPurge.ts),
Is Baby Out Yet?'s per-tag jobs
[`projects/isbabyoutyet/backend/convex/cacheInvalidation.ts`](../../projects/isbabyoutyet/backend/convex/cacheInvalidation.ts).

## Shared pages and Sentry traces

`@workspace/cdn-purge/trace-meta`'s `withoutSharedTraceMeta(response)`
takes Sentry's `<meta name="sentry-trace">` and `<meta name="baggage">` out
of an HTML response the CDN may keep (a `Vercel-CDN-Cache-Control` or
`Cloudflare-CDN-Cache-Control` that isn't `private` or `no-store`). Sentry's `wrapFetchWithSentry` writes them
into every page so the browser continues the server's trace, but a cached
copy would put every visitor who gets it into that one request's trace.
Sentry adds them after the app's own caching step, so each app's
`server.ts` wraps the Sentry-wrapped entry:

```ts
const app = wrapFetchWithSentry({ fetch });
export default createServerEntry({
  fetch: async (request, opts) => withoutSharedTraceMeta(await app.fetch(request, opts)),
});
```
