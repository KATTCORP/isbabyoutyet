# `@sous-vide-guide/web`

TanStack Start app with Paraglide (`sv`, `en-GB`, `en-US`). The rules shared by
every web app are in [`projects/`](../../README.md).

Run `pnpm dev-sous` from the repo root to serve it at
[localhost:3002](http://localhost:3002).

## Content

Rows live in `src/data/sousVide.ts` (`getSousVideEntries(t)`). Numbers and ids
are code. Names, doneness, and search aliases go through `createContentT`
(`src/lib/content-t.ts`), with English literals as keys in
`messages/{en-GB,en-US,sv}.json`. UI chrome uses Paraglide `m.*`. Keep doneness
steps coldest-first, because the per-cut ladder (`src/lib/group-cuts.ts`)
renders them in source order. Detail-sheet notes, including safety notes, and
their sources live in `src/data/cutGuide.ts`.

## UX contracts

- **Header** is sticky and holds color mode (`@workspace/ui-patterns/mode-toggle`, via
  `next-themes` in `__root.tsx`), the °C/°F toggle, and the language dropdown
  (region codes GB / US / SE, no emoji flags). Dark tokens are in
  `src/styles/app.css`.
- **Pinned bars** (site header, category dock, sticky category titles) all use
  opaque `bg-background` with no `backdrop-blur`, so they look the same and
  content never shows through.
- **Unit:** an explicit `?unit=c|f` always wins. Otherwise the default is °F
  for `*-US` locales and °C elsewhere (`defaultTemperatureUnit`).
  `unitSearchMiddleware` removes `?unit=` when it matches the locale default.
  The locale comes from the Paraglide cookie, falling back to
  `Accept-Language` (`src/lib/locale-strategy.ts`). Changing language applies
  that locale's default unit: the switcher shows a toast when the unit flips,
  and `setLocaleInPlace` persists the locale without a reload. Unit and
  language switches keep the scroll position.
- **More info drawer:** the URL hash alone controls it (`#info-<cutId>`, via
  `src/lib/info-hash.ts`), so a shared link scrolls to the card. Opening and
  closing navigate with `replace: true`, `resetScroll: false`, and
  `hashScrollIntoView: false`, and closing clears the hash. Legacy
  `?info=<cutId>` links redirect to the hash form in the index route.
- **Search** writes `?q=` with `replace: true` and `resetScroll: false`. The
  input is uncontrolled (`defaultValue`, never re-keyed) so focus survives
  navigation, and filtering runs through `useDeferredValue`.
- **Categories** are in-page `#anchor` links, not filters, and there is no
  "All" chip. They sit in a dock that is `position: fixed` at the bottom on
  phones and a sticky row on `sm+`. Keep the dock out of any ancestor with
  `backdrop-filter` or `transform`, and keep `main`'s bottom padding. While
  searching, the dock shows the result count instead.
- **Scroll offsets:** `--sticky-chrome-h` in `src/styles/app.css` is
  everything pinned up top: `--site-header-h`, plus `--category-dock-h` on
  `sm+` (the dock's height is set from it too). A section's `scroll-mt` and its
  title's sticky `top` are both `calc(var(--sticky-chrome-h) - 1px)`, and the
  title is the section's first box (never `pt-*` on the section), so a
  `#category` jump lands the title flush under the chrome. Sections abut: the
  gap between them is bottom padding on the list wrapper inside each section,
  so the next title pushes the current one off with no empty band between
  them (only the first section has a top margin). The
  1px overlap closes a mobile compositor page-bg slit under the site header.
  The active-section spy (`useActiveSection`, the one audited hook
  seam here) reads the same `scroll-margin-top`, so changing it moves both.
- **Category links** (dock chips and title permalinks) are plain
  `<a href="#…">`: native fragment navigation re-scrolls even when the hash is
  already in the URL, where a router `Link` to the current URL does nothing.
  CSS `scroll-behavior: smooth` animates them. `aria-current="location"` comes
  from the router's `location.hash`, which the router updates on `popstate`.
  Cut permalinks and `navigate({ hash })` go through the router, whose
  `defaultHashScrollIntoView` in `src/router.tsx` passes explicit options
  (iOS Safari needs them).
- **Layout:** one column of cards at every width, inside `max-w-3xl`.

## Deploy (Vercel)

This app has its own Vercel project; do not repoint the Is Baby Out Yet
project. [`vercel.json`](vercel.json) sets the framework, install command,
and build command. In the dashboard, set Root Directory to
`projects/sous-vide-guide/web`, turn on "include source files outside Root
Directory", and leave the output directory empty. The app runs without env
vars. To report to Sentry, set `VITE_SENTRY_DSN` (project
`personal-sous-vide-guide`) and `SENTRY_AUTH_TOKEN` so production builds upload
source maps. See [`packages/sentry`](../../../packages/sentry/README.md).
With the DSN set, Sentry gets:

| From                                   | What                                                                                                                                                                             | How                                                                  |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The browser                            | Errors, the router's caught errors, traces (not its `console`)                                                                                                                   | `src/instrument.client.ts`                                           |
| The Vercel function (server rendering) | Errors, traces, and every `console` line as [Sentry Logs](https://trpclabs.sentry.io/explore/logs/), with email addresses and other personal data cut out (`redactPersonalData`) | `src/instrument.server.ts`, `wrapFetchWithSentry` in `src/server.ts` |

There is no backend.

### CDN cache

The page is server-rendered, but the HTML is cached on Vercel's CDN for a day
and served stale while it revalidates (cache keys are per deployment, so a
deploy never serves old HTML). Browsers always revalidate. The page's locale
decides the cache key, and Vercel will not vary on `Cookie`:

- Visitors without the locale cookie share one entry per `Accept-Language`
  (`Vary: Accept-Language`).
- Visitors with the cookie are rewritten by the CDN routes in
  [`src/lib/locale-cache-key.ts`](src/lib/locale-cache-key.ts) to
  `/?__locale=<cookie>`. The server strips the param before routing.
- [`withCdnCache`](src/lib/cdn-cache.ts) only marks a response cacheable when
  its rendered locale matches its key, so a forged `__locale` cannot poison
  the cache.
- Paraglide adds `Vary: Cookie` to every response, which would keep Vercel
  from caching the page at all; `server.ts` drops it again from a response
  `withCdnCache` shared (`withoutCookieVary`), since the cookie is already
  in the cache key.
- Sentry writes the request's trace into the page's `<head>`;
  `server.ts` takes it out of a page the CDN shares
  (`withoutSharedTraceMeta`, [`@workspace/cdn-purge/trace-meta`](../../../packages/cdn-purge/README.md#shared-pages-and-sentry-traces)),
  or every visitor who got the copy would join that one trace.

Fingerprinted `/assets/*` are `immutable` (Nitro's default).

## Deploy (Cloudflare)

The app also runs on Cloudflare Workers, beside Vercel, until its domain has
moved. [`alchemy.run.ts`](alchemy.run.ts) describes the deployment for
[Alchemy](https://alchemy.run):

- The stage `prod` is the Worker `sous-vide-guide`:
  [sous-vide-guide.alexander-8bb.workers.dev](https://sous-vide-guide.alexander-8bb.workers.dev).
  Alchemy refuses to delete it (`protect`).
- `sous-vide.katt.dev` reaches it through `marvetta.com`'s zone, because
  `katt.dev` itself is still at Vercel. Temporary: see the comment in
  `alchemy.run.ts`.
- Any other stage is a [Worker Preview](https://alchemy.run/cloudflare/compute/previews)
  of that Worker, named after the stage. It has its own URL and never takes
  production traffic.
- What is deployed is recorded in the account's `alchemy-state-store` Worker,
  which every project in the account shares.

[Pushes and pull requests deploy it](../../README.md#cloudflare-deploys). Production
refuses to deploy without `VITE_SENTRY_DSN`, or Sentry would silently go quiet.

What differs from Vercel:

- **Build:** Alchemy adds its own Cloudflare plugin to the Vite build, so
  `vite.config.ts` leaves out Nitro and its workarounds
  (`ALCHEMY_CLOUDFLARE_VITE_INJECTED`).
- **Cache:** Cloudflare keeps each page for a day, per deployed version, host,
  `Accept-Language` and cookie
  ([`src/lib/workers-cache.ts`](src/lib/workers-cache.ts)), so no language
  reaches another visitor and no deploy serves an old page. `/assets/*` are
  `immutable` through the header rule in `alchemy.run.ts`, in production only:
  this Alchemy version drops the rule from previews. Why it is so:
  [caching on Cloudflare](../../README.md#caching-on-cloudflare).
- **Search engines:** answers on `*.workers.dev` carry `X-Robots-Tag: noindex`
  ([`src/lib/workers-dev.ts`](src/lib/workers-dev.ts)), so the copy never
  competes with the real address.
- **Sentry:** `@sentry/cloudflare` sends the errors, traces and logs. No source
  maps are uploaded, so stack traces are minified.
