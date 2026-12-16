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
| `/studio/…`                                     | The coach's manage app; see [Manage app](#manage-app)                                                                           |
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
  messages (`authErrorMessage`). The browser client is a
  `SessionConvexReactClient` (copied from Is Baby Out Yet?): it holds a
  mutation while the token refreshes, and rejects it with
  `SessionExpiredError` instead of sending it anonymously once the session
  is gone.
- **Forms** use `useZodForm` + `Form` + `SubmitButton`
  ([`src/components/Form.tsx`](src/components/Form.tsx)): zod validation,
  `@workspace/form-guard` registration, and a toast for a failed submit. The
  views in `src/components/auth/` take their flow as a prop, so tests render
  them under a memory router without an auth client.
- Auth pages are `noindex`; `/_auth` pages are also `private, no-store`.

## Manage app

Everything a signed-in coach does, under `/studio`. Components are in
[`src/components/manage/`](src/components/manage/) (presentational `…View`s
with data and handlers as props); routes in
[`src/routes/_auth/studio/`](src/routes/_auth/studio/).

| Route                                                                              | What                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/studio`                                                                          | Where sign-in lands: redirects to the coach's first studio, or to onboarding without one                                                                                                                                                                                                                             |
| `/studio/new`                                                                      | Onboarding: name, main language, time zone, currency, beside a live page preview and the address we'll suggest; also "New studio" from the switcher                                                                                                                                                                  |
| `/studio/$studioId`                                                                | Shell (sidebar on desktop; top bar and tab bar on a phone; studio switcher; account menu with language and sign out) around the **overview**: greeting, today, revenue / bookings / attendance / fill, coming up, waiting lists, new clients, the public page, a booking-paused banner and a claim-your-address card |
| `/studio/$studioId/welcome?handle=`                                                | Onboarding's last step, over the new overview: claim the suggested handle (or another) with a live check                                                                                                                                                                                                             |
| `/studio/$studioId/schedule?view=week\|list\|past&week=`                           | Week grid (any `week` date snaps to its Monday), the next 35 days, or past sessions page by page                                                                                                                                                                                                                     |
| `…/schedule/$sessionId`                                                            | Session panel over the schedule (keeps its search): roster with attendance (optimistic), mark paid, the waiting list with promote                                                                                                                                                                                    |
| `…/schedule/$sessionId/cancel`, `…/schedule/$sessionId/bookings/$bookingId/cancel` | Cancel the whole session (reason, everyone refunded), or one booking with a full / partial / no refund                                                                                                                                                                                                               |
| `/studio/$studioId/offerings?show=current\|archived`                               | Offerings grouped by kind, drafts after published                                                                                                                                                                                                                                                                    |
| `…/offerings/new/$kind`, `…/offerings/$offeringId`                                 | The editor panel (en/sv tabs, price, spots, length, level, tags, weekly rule), publish / move to drafts / archive, and a course's or PT's dated sessions                                                                                                                                                             |
| `/studio/$studioId/clients?q=&sort=`                                               | Clients with lifetime value, bookings and last visit; search and sort run on the loaded rows                                                                                                                                                                                                                         |
| `…/clients/$customerId`                                                            | Client panel: history (linking to sessions), orders, queue places and private notes                                                                                                                                                                                                                                  |
| `/studio/$studioId/settings`, `/address?handle=`, `/look`, `/website`, `/booking`  | Studio details and location; claim or rename the handle (live check, old links redirect); theme and accent with a live preview; bio, highlights, FAQ and testimonials in both languages; cancellation window and pausing booking                                                                                     |

- **URLs use the studio's Convex id**, not its slug. The id never changes
  (a handle can be renamed, a placeholder id is replaced as the address),
  the area is private to the owner, and every owner query takes it, so the
  child routes' loaders start beside the shell's instead of after a slug
  lookup. The shell's loader 404s an id that isn't in `studios.mine`, after
  re-reading that list once (a studio created a moment ago).
- **Overlays and edit dialogs are nested routes** opened over the page they
  belong to, with [`useRouteOverlay`](src/lib/overlay-nav.ts) (open after a
  frame so Base UI animates, close by going back) and its form guard.
  A search-only URL update while a guarded form is dirty (the live handle
  check) navigates with `ignoreBlocker`.
- **Live checks through the URL:** the handle field writes `?handle=`, and the
  route's `loaderDeps` load `studios.checkHandle` for exactly what was typed.
- **Time:** queries that take `now` get [`minuteNow()`](src/lib/now.ts).
  Dates and money go through [`format.ts`](src/lib/format.ts) in the UI's
  language (`localized()` picks the coach-written side, falling back to the
  other when one is blank). Backend errors are translated by code
  ([`studio-errors.ts`](src/lib/studio-errors.ts)).
- **Design.** A calm warm surface with Marvetta's plum for app actions, and
  the studio's own accent for personal touches: its mark, the active nav
  item, fill bars, highlights. `data-accent="{key}"` sets
  `--studio-accent` (`bg-studio`, `bg-studio-soft`, `text-studio-ink`), and
  `data-studio-theme="{key}"` styles the page preview; both live in
  [`app.css`](src/styles/app.css). Source Serif for titles and big numbers
  (tabular), Source Sans for everything else; generous panels
  (`rounded-2xl`), quiet borders, short rise-in and fill animations that
  respect reduced motion.

## Tests

Vitest runs in Node; files that render opt into jsdom
(`// @vitest-environment jsdom`), and server code (`request-convex.ts`, the
`/api/auth/*` proxy) is tested in Node.
[`src/test/stubBetterAuthHost.ts`](src/test/stubBetterAuthHost.ts) keeps the
Better Auth client importable; `renderWithRouter` renders a view under a
memory router; `stubQueryClientResource` answers a loader's Convex queries.
Route tests render the whole app with `renderApp` (the generated route tree,
root document included, rendered into `document` itself: rendered into a
`<div>`, React loops after the first Base UI portal) over
`fakeConvexSessionResource`, an in-memory Convex backend whose `profile.get`
follows the client's token. Register a query's answer with
`session.answer(api.x.y, run)` and a mutation's with `session.onMutation`;
mutations are recorded (`sentMutations`) and re-run the live queries.
[`studioFixtures.ts`](src/test/studioFixtures.ts) has a small Kraft Muay
Thai (`answerStudio(session, studioWorld())`) on a fixed Tuesday
(`fixedClockResource()`). Better Auth's requests are answered by
`stubAuthServerResource`.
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
