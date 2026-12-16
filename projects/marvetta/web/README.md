# `@marvetta/web`

TanStack Start app with Paraglide (`en-GB` base, `sv`). The rules shared by
every web app are in [`projects/`](../../README.md); the product overview is
in [the project README](../README.md).

Run `pnpm dev-marvetta` from the repo root to serve it at
[localhost:3003](http://localhost:3003) beside its local Convex backend. The
first `pnpm dev` copies [`.env.example`](.env.example) to `.env.local`, which
points the app at that backend (`VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`,
`VITE_SITE_URL`).

## Layout

- `/` ([`src/routes/index.tsx`](src/routes/index.tsx)) renders the
  presentational `ComingSoonView`
  ([`src/components/coming-soon.tsx`](src/components/coming-soon.tsx)),
  whose footer links to coach sign-in (hidden from gated visitors) and whose
  last section is the waitlist, styled as a start list
  ([`src/components/waitlist.tsx`](src/components/waitlist.tsx)). The form
  posts to `/` itself (`server.handlers.POST`), which calls Convex
  `waitlist.join` from the server
  ([`src/lib/waitlist-form.ts`](src/lib/waitlist-form.ts)). Without
  JavaScript the browser posts and follows a 303 to
  `/?waitlist=<status>#waitlist`; once hydrated, the page posts the same form
  with `fetch` (JSON answer) and navigates to that URL itself, with
  `useTransition` for the pending state.
- `/early-access` ([`src/routes/early-access.tsx`](src/routes/early-access.tsx))
  is the unlisted unlock page. Its forms post natively to the same URL
  ([`src/lib/early-access.ts`](src/lib/early-access.ts)); see
  [the launch gate](../README.md#launch-gate).
- **The launch gate** is global request middleware in
  [`src/start.ts`](src/start.ts) (with Sentry's and the CSRF middleware). It
  also hands the router its verdict (`{ gated, unlocked }`) as server
  context; the root loader returns it, renders it onto `<html>` as
  `data-gated` / `data-unlocked`, and reads it back from there when it runs
  in the browser ([`src/lib/launch-state.ts`](src/lib/launch-state.ts)).
- `robots.txt` and `sitemap.xml` are server routes
  ([`src/lib/crawl.ts`](src/lib/crawl.ts)). The root marks every page
  `noindex`; only `/` overrides it.
- Copy is in `messages/{en-GB,sv}.json` (Paraglide `m.*`); every new string
  goes in both. The contact address and canonical origin are in
  [`src/lib/site.ts`](src/lib/site.ts).
- **Locale** comes from the `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
  (`en*` → `en-GB`, `sv*` → `sv`, see `src/lib/map-language-tag.ts`), then
  `en-GB`. The header's language buttons persist the choice in the cookie
  without a reload (`setLocaleInPlace`) and invalidate the router so the root
  `beforeLoad` pushes the new locale through route context.
- **Look:** a stopwatch over a running track. Cream paper, near-black ink,
  tartan red and a lime highlighter; Archivo (condensed, black, italic caps
  via `.font-display`) with JetBrains Mono for labels and times. The light
  and dark tokens are in [`src/styles/app.css`](src/styles/app.css): the
  shadcn variables, so `@workspace/ui` follows, plus the track's own
  (`--ink`, `--cream`, `--lime`, `--track`, `--lane`, `--watch-*`). The
  page's stopwatch, lanes and splits board are styled in
  [`src/styles/coming-soon.css`](src/styles/coming-soon.css). Motion stops
  under `prefers-reduced-motion`; the stopwatch then reads 0:30 at once.
- **Color mode** is `next-themes` (set up in `__root.tsx`) with the shared
  `ModeToggle`.
- The favicon is a single SVG (`public/favicon.svg`), the stopwatch mark that
  [`logo.tsx`](src/components/logo.tsx) draws in the header. There is no web
  app manifest, service worker or PNG icon set yet.

## Auth

Copied from Is Baby Out Yet?'s web app and slimmed down; nothing is imported
from `@isbabyoutyet/*`.

| Route                                           | What                                                                                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `/auth/login`                                   | Email + password. Returns to `?redirect=` (same-origin paths only, [`safe-redirect.ts`](src/lib/safe-redirect.ts)) or `/studio` |
| `/auth/signup`                                  | Name, email, password and **invite code**; see [the backend README](../backend/README.md#coach-sign-up-is-invite-only)          |
| `/auth/forgot-password`, `/auth/reset-password` | Reset link by email; the page says the same whether or not the address has an account                                           |
| `/_auth`                                        | Layout guard: its loader reads `profile.get` and redirects signed-out visitors to login (no async `beforeLoad`)                 |
| `/studio`                                       | Stub: "Signed in as {name}" and sign out                                                                                        |
| `/api/auth/*`                                   | Proxies Better Auth to the Convex deployment's HTTP actions ([`auth-server.ts`](src/lib/auth-server.ts))                        |

While the launch gate is up, every route above 404s in production for
visitors without early access; previews and `vite dev` are not gated.

- **Plumbing.** [`router.tsx`](src/router.tsx) builds one raf-query client per
  server request, reading Convex through the request's session token
  ([`request-convex.ts`](src/lib/request-convex.ts)), and a live client over
  the Convex websocket in the browser (`@workspace/convex-query`). The server
  render hands the browser its token, so it starts authenticated without a
  round trip; a request without a session cookie never asks for one.
- **Flows.** [`auth-client.ts`](src/lib/auth-client.ts) holds sign-in,
  sign-up, sign-out and reset. Each waits for `profile.get` to match the new
  identity before it navigates, and maps Better Auth's error codes to catalog
  messages (`authErrorMessage`). There are no browser mutations yet; with
  the first one, bring over Is Baby Out Yet?'s `SessionConvexReactClient`
  (it stops mutations from going out anonymously after a session expires).
- **Forms** use `useZodForm` + `Form` + `SubmitButton`
  ([`src/components/Form.tsx`](src/components/Form.tsx)): zod validation,
  `@workspace/form-guard` registration, and a toast for a failed submit. The
  views in `src/components/auth/` take their flow as a prop, so tests render
  them under a memory router without an auth client.
- Auth pages are `noindex`; `/_auth` pages are also `private, no-store`.

## Tests

Vitest runs in Node; files that render opt into jsdom
(`// @vitest-environment jsdom`), and server code (`request-convex.ts`, the
`/api/auth/*` proxy) is tested in Node.
[`src/test/stubBetterAuthHost.ts`](src/test/stubBetterAuthHost.ts) keeps the
Better Auth client importable; `renderWithRouter` renders a view under a
memory router; `stubQueryClientResource` answers a loader's Convex queries.
Route tests render the whole app with `renderApp` (the generated route tree,
root document included) over `fakeConvexSessionResource`, an in-memory
Convex backend whose `profile.get` follows the client's token, and answer
Better Auth's requests with `stubAuthServerResource`.
The backend's own tests cover the invite check against a real (in-memory)
Convex.

## Deploy (Vercel)

[`vercel.json`](vercel.json) sets the framework, install, ignore and build
commands. The build is a Turbo run of three uncached tasks, the same graph as
Is Baby Out Yet?:

- `@marvetta/backend#deploy:vercel` pushes `../backend` and writes its URLs to
  `.env.production.local` here
  ([`deployVercel.ts`](../backend/scripts/deployVercel.ts)).
- Then two run side by side: `build:vercel` builds this app with `vite build`,
  and `@marvetta/backend#configure:vercel` sets the backend's runtime env
  ([`configureVercel.ts`](../backend/scripts/configureVercel.ts)).

Turbo hashes a task's files before its dependencies run, so a cached web build
could point at the wrong backend; that is why nothing in the run is cached. It
runs with `--env-mode=loose`, so every task sees the Vercel project's
variables without listing them in `turbo.json`. The `build` task stays strict
and cached for local and CI builds.

In the Vercel dashboard (project `marvetta`): Root Directory
`projects/marvetta/web`, "include source files outside Root Directory" on,
output directory empty. Environment variables:

| Variable                                                                  | Where                                        | Used by                                                             |
| ------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| `CONVEX_DEPLOY_KEY`                                                       | Production (prod key), Preview (preview key) | `deploy:vercel`                                                     |
| `BETTER_AUTH_SECRET`, `COACH_INVITE_CODE`, `EMAIL_FROM`, `RESEND_API_KEY` | Production and Preview                       | `configure:vercel`, synced to Convex; a missing one fails the build |
| `VITE_SENTRY_DSN`, `SENTRY_DSN`                                           | Production and Preview                       | Sentry (`personal-marvetta`)                                        |
| `SENTRY_AUTH_TOKEN`                                                       | Production                                   | Source-map upload                                                   |
| `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY`, `STRIPE_MODE`         | Preview                                      | Nothing yet (later milestones)                                      |

Each branch gets its own Convex preview backend, seeded with the
[test coaches](../README.md#test-accounts): pick one from the login page's
**Test account** dropdown (shown in `vite dev` and wherever
`VITE_HAS_DEMO_LOGIN=true`, never in production), or sign up with the
Preview `COACH_INVITE_CODE`. Convex
reports uncaught function errors to the same Sentry project once its Sentry
integration is enabled per deployment (see
[the backend README](../backend/README.md#deploy-vercel)) and
[`packages/sentry`](../../../packages/sentry/README.md).
