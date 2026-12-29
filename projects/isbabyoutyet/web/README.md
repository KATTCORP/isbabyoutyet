# `@isbabyoutyet/web`

TanStack Start app for Is Baby Out Yet? Runs on
[localhost:3000](http://localhost:3000) under `pnpm dev`. The rules shared by
every web app are in [`projects/`](../../README.md), and the domain terms are in
[the product doc](../README.md#domain-language).

## Overlays

Baby settings, post-update, share preview, and photo lightboxes
(`/baby/$publicId/{settings,post,share,photo}`,
`/baby/$publicId/updates/$updateId/photo`) are nested child routes rendered
into the baby layout's `<Outlet />`, so the page underneath stays mounted. They
open with a pushed history entry and close by going back, using
`@/lib/overlay-nav`. Each overlay has two hooks over one spec:

- **`use…Overlay(params)`** in the route component owns the open state and the
  form guard. Spread `overlay.rootProps` onto the Base UI Root and wrap forms
  in `<FormGuardScope guard={overlay.guard}>`. `overlay.close()` closes
  unconditionally (after a save). `overlay.requestClose()` behaves like a user
  dismissal. Spread `overlay.closeLinkProps` onto in-overlay close CTAs.
  Presentational components take `OverlayControl`; tests build one with
  `WithOverlayControl` (`@/test/overlayControl`).
- **`use…OverlayLinks(params)`** in layouts and nav docks returns
  `{ openLink, closeLink, dismiss }`. Pass `openLink` to a real `<Link>` so the
  child loader runs before the click. `dismiss()` goes through the mounted
  overlay's guard and falls back to history only when nothing is mounted.

Close navigation runs from `onOpenChangeComplete(false)` with
`ignoreBlocker: true`. The guard has already approved the dismissal, and a
blocked navigation would leave the URL on an invisible overlay. Keep
`replace: true` for slug canonicalization and auth redirects.

## Forms (`@workspace/ui-patterns/form`)

Every form is `useStandardForm` + `Form` from
[`@workspace/ui-patterns/form`](../../../packages/ui-patterns/src/form/README.md),
under `AppFormProvider` (`@/components/app-form-provider`), which the root
route mounts. It shows the "Discard unsaved changes?" prompt and handles
submit errors a form didn't: a `UserFacingError` (`@/lib/user-facing-error`:
a refused sign-in, an expired session, a denied notification permission)
toasts its own message; anything else toasts "Failed to submit form" and goes
to Sentry. Throw a `UserFacingError` for a message written for the person.

Each `useStandardForm` picks an `unsaved` mode, by the rule in the form README:

- A draft (`{ draft, omit }`) for a page form that makes something: adding a
  baby, an encouragement message (`encouragement-message:<babyId>`, filled
  back in silently), a permalink transfer.
- `"prompt"` for every form in a dialog, popover or sheet, and for edits of
  saved data.
- `"lose"` for login, sign-up and password-reset pages, selects that save as
  they change, and one-button forms outside an overlay.

Overlays guard their own dismissal: `useFormGuard(...)`, its `rootProps` on
the Base UI Root, and the forms inside `<FormGuardScope guard={guard}>`.

- Editors opened from a trigger: `useFormGuard({ defaultOpen: false })`, then
  `<Popover {...guard.rootProps}>`.
- When something else owns the open state: `useFormGuard({ open, onOpenChange })`.
  Route overlays get this from `use…Overlay`.

After a successful save, close with `guard.close()`. Never save from
`DialogClose` / `PopoverClose`: they unmount the overlay before the mutation
finishes and skip the guard. Controls that persist immediately
(notification switches) are not forms. Is Baby Out Yet?'s own `SubmitButton`
(an icon that turns into a spinner) and `FormCancelButton` are in
`@/components/form-buttons`.

## i18n

UI copy uses English literals as catalog keys: `useI18n().t("…")`, with base
locale `en-GB` and messages in `messages/{locale}.json`. Paraglide handles
locale detection and cookies.

## Tests

Use `createConvexTestHarness` with `renderWithConvexTest` /
`renderMountedFileRoute` so components and routes run against in-memory
`convex-test`. Seed with `seedOwnedBaby`, `signUpTestUser`, or
`seedBabyWithPhoto`, and switch callers with `harness.withIdentity`.

## Caching

Vercel's CDN keeps server responses so most visitors never reach the server.
[`src/lib/cache.ts`](src/lib/cache.ts) holds all of it, in three rules:

1. **Private unless shared.** A response is `private, no-store` unless its
   route shares it: a page with `headers: () => sharedCacheHeaders(…)`, a
   resource by returning `withSharedCache(response, …)`.
2. **Shared means anonymous.** A session or language cookie makes a request
   _personal_: its response is rendered for that visitor and never stored.
   Vercel will not key its cache on `Cookie` (a response with `Vary: Cookie`
   is not cached at all, so `finishCaching` drops the one Paraglide adds
   from shared responses), so the CDN routes in
   [`src/lib/personal-cache-key.ts`](src/lib/personal-cache-key.ts) send
   personal requests to their own URL (`?__personal=1`, stripped in
   `server.ts`). A redirect, an error or a write is never shared either.
3. **A shared response lives until it expires or its tag is purged.** A
   deploy starts an empty cache, because Vercel keys it per deployment.
   Browsers ask the CDN every time.

| What                                | Same for                                           | Until                                                     |
| ----------------------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| A baby's page and its overlays      | every anonymous visitor                            | its data changes, or its day ends                         |
| A baby's manifest                   | everyone                                           | its data changes, or its day ends                         |
| A baby's share image (`/og/baby/…`) | everyone                                           | never: the URL names its content, so browsers keep it too |
| Homepage, login, signup, `/og`      | anonymous visitors with the same `Accept-Language` | the next deploy                                           |
| `/og/preview`                       | anonymous visitors with the same `Accept-Language` | a day                                                     |
| `robots.txt`                        | everyone                                           | the next deploy                                           |
| `sitemap.xml`                       | everyone                                           | a day                                                     |
| Everything else                     | nobody                                             |                                                           |

**A baby's data changes:** every shared response about a baby carries the tag
`baby:<id>`. The Convex triggers in
[`triggers.ts`](../backend/convex/triggers.ts) purge it on any write to what
the public page reads (the baby, its feed, its owner's language and time zone),
through a durable job that calls `/api/cache/purge` here
([`cacheInvalidation.ts`](../backend/convex/cacheInvalidation.ts)), signed
with a token both derive from `BETTER_AUTH_SECRET`, or
[`WEB_BACKEND_SECRET`](#caching-there) if set
([`@workspace/cdn-purge`](../../../packages/cdn-purge/README.md)). Without
Vercel's purge API (outside a Vercel function) the route answers `503`, and
the job is retried. A mutation
that writes those tables must be a `mutationWithTriggers`. A migration is not,
so a page it changes stays as it was until the day ends or the next deploy.

**A baby's day ends:** at midnight in the baby's time zone the countdown
moves on, and so does the day in the share image's URL.

**Shared HTML must be the same for everyone it is shared with.** A baby page
is in the baby's language, so nothing in it may come from the visitor's. Text
that ages ("5 minutes ago", the countdown) reads the clock from
[`useNow`](src/lib/use-now.tsx): the browser hydrates at the moment the
server rendered, whenever that was, and then moves to its own clock.

**No shared Sentry trace.** Sentry writes the request's trace into each
page's `<head>`; `server.ts` takes it out of a page the CDN shares
(`withoutSharedTraceMeta`, [`@workspace/cdn-purge/trace-meta`](../../../packages/cdn-purge/README.md#shared-pages-and-sentry-traces)),
or every visitor who got the copy would join that one trace.

**No session cookie, no auth round trip.** A request without one renders
anonymously without asking Convex for a token, and tells the browser so. The
browser then opens its live connection as an anonymous visitor at once,
instead of holding it back for two `/api/auth/convex/token` answers
(`setClientAnonymous`).

To check a deployment, request a page twice without cookies and look for
`x-vercel-cache: HIT` on the second response.

## Deploy (Vercel)

[`vercel.json`](vercel.json) sets the framework, install command, and build
command. The build is a Turbo run of three uncached tasks:

- `@isbabyoutyet/backend#deploy:vercel` pushes `../backend` and writes its URL
  to `.env.production.local` here
  ([`deployVercel.ts`](../backend/scripts/deployVercel.ts)).
- Then two run side by side: `build:vercel` builds this app with `vite build`,
  and `@isbabyoutyet/backend#configure:vercel` sets the backend's env, runs
  migrations, and seeds it
  ([`configureVercel.ts`](../backend/scripts/configureVercel.ts)).

Turbo hashes a task's files before its dependencies run, so a cached web build
could point at the wrong backend; that is why nothing in the run is cached. It
also runs with `--env-mode=loose`: every task sees the Vercel project's
variables, so `turbo.json` doesn't list the ones only the deploy reads. The
`build` task stays strict and cached for local and CI builds.

In the dashboard, set
Root Directory to `projects/isbabyoutyet/web`, turn on "include source files
outside Root Directory", leave the output directory empty, and enable Git LFS
so the demo photos in `backend/assets/` are downloaded.

Set `VITE_SENTRY_DSN` to the `personal-isbabyoutyet` DSN and `SENTRY_AUTH_TOKEN`
so production builds upload source maps. See
[`packages/sentry`](../../../packages/sentry/README.md). Sentry then gets
every error and every log line, in one project
([Logs](https://trpclabs.sentry.io/explore/logs/?project=4512380159787008),
[Issues](https://trpclabs.sentry.io/issues/?project=4512380159787008)):

| From                           | What                                                                                                   | How                                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The browser                    | Errors, the router's caught errors, traces. Not its `console`                                          | `src/instrument.client.ts`                                                                                                                                                                                                              |
| The Vercel functions           | Errors, traces, and every `console` line as Sentry Logs                                                | `src/instrument.server.ts`, `wrapFetchWithSentry` in `src/server.ts`                                                                                                                                                                    |
| Convex: failures               | Every function that fails, tagged `runtime: convex`                                                    | Convex's Sentry exception integration ([backend](../backend/README.md#sentry))                                                                                                                                                          |
| Convex: log lines (production) | Every `console` line as Sentry Logs, with `runtime: convex`, `convex.function` and `convex.request_id` | Convex's webhook log stream → `/api/logs/convex` ([`src/routes/api/logs/convex.ts`](src/routes/api/logs/convex.ts), `handleConvexLogStream`; `401` unless Convex signed it with `CONVEX_LOG_STREAM_SECRET`, `503` without the variable) |

Email addresses, Web Push endpoints, the keys in password-reset links,
the baby's public ID in `/baby/<publicId>` (made from its name; it becomes
`/baby/:publicId`) and the text in a query (`/preview?name=…`, the `text=…` of
the share card's font request) are cut out of all of it (`redactSecrets` in
[`src/lib/redact-sentry.ts`](src/lib/redact-sentry.ts), on top of
`redactPersonalData`). `CONVEX_LOG_STREAM_SECRET`
(Vercel, Production, Sensitive) is written by the backend's
`pnpm setup:log-stream`; it is optional, and read at request time.

## On Cloudflare Workers

Vercel serves the site. The app also builds and runs as a Worker, so that it can
[move](../../README.md#cloudflare-deploys); nothing deploys it there yet. Alchemy
sets `ALCHEMY_CLOUDFLARE_VITE_INJECTED` on a build and adds its own Cloudflare
plugin, and [`vite.config.ts`](vite.config.ts) then leaves out Nitro. What
differs there:

- **Entry:** [`src/server.workers.ts`](src/server.workers.ts), around the same
  `server.ts`.
- **Visitor's address:** Better Auth's rate limits count by the address that
  calls Convex, and every Worker calls from the same one: three wrong passwords
  would lock everyone out. So the Worker names the visitor's address in a header
  signed with the secret both share ([below](#caching-there))
  ([`clientIp.ts`](../backend/src/clientIp.ts)). Convex counts by it and doesn't
  keep it with the session. If the secret is missing, the Worker logs
  `client_ip.no_secret`; if the two differ, Convex logs
  `auth.client_ip_not_verified`.
- **Share images:** `#og-renderer` (`imports` in `package.json`) loads satori
  and resvg as WebAssembly, since a Worker can't load resvg's native addon.
  Same versions, same bytes (`og-renderer.test.tsx`), about three times the CPU,
  which is why Vercel keeps the addon.
- **Search engines:** `*.workers.dev` answers `noindex`.
- **After a deploy:** a page that misses its scripts reloads itself
  ([`asset-recovery.ts`](src/lib/asset-recovery.ts),
  [why](../../README.md#caching-on-cloudflare)).
- **Vercel Analytics** is left out.

### Caching there

The [rules and the table above](#caching) hold, with
[Workers Cache](https://developers.cloudflare.com/workers/cache/) in place of
Vercel's CDN. It sits in front of the Worker and would give a signed-in visitor
the page it kept for everyone. So the Worker has two entrypoints
([`src/lib/workers-cache.ts`](src/lib/workers-cache.ts)):

```text
visitor ─► default (not cached) ─┬─ session or language cookie, or a write ─► render it here
                                 └─ any other read ─► Workers Cache ─► AnonymousReads ─► render it
```

- **`default`** runs on every request. A personal one never reaches the cache, so
  a signed-in visitor is never given an anonymous page.
- **`AnonymousReads`** is cached. It takes the cookies off a request before it
  renders, so nothing private can be kept, not even for a cookie nobody thought
  of. Other cookies (analytics) still get a hit.
- A page is kept per deployed version, URL, `Accept-Language` and `Host`. What
  `cache.ts` does not share says `no-store`: Cloudflare keeps an answer without
  a word for hours.
- A signed-in visitor's manifest and share image are rendered, not taken from
  the cache as on Vercel. The answer is the same.
- **A purge** only reaches the cache of the entrypoint that asks. The route asks
  `AnonymousReads` to. Cloudflare takes 5 purges a minute (25 at once) and
  refuses the rest: the route then fails, and Convex tries again within five
  minutes.

The stack must set `cache: { enabled: false }` and `entrypoints: { default: { cache:
{ enabled: false } }, AnonymousReads: { cache: { enabled: true } } }`, without
`crossVersionCache`. To check: the second anonymous request has
`cf-cache-status: HIT`, one with a session cookie has no such header.

**`WEB_BACKEND_SECRET`** signs purges and visitors' addresses. It is optional: set
it in Convex and on every host, or nowhere. Without it `BETTER_AUTH_SECRET` signs,
as on Vercel, and has to be on this host too.

While only one side has it, a host answers `401` to purges, and baby pages stay
old until the job is tried again (within five minutes). To add it on a live
site, set it on Vercel, redeploy, and then set it in Convex at once.
