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

## Deploy

The app runs on Cloudflare Workers. There is no backend.
[`alchemy.run.ts`](../alchemy.run.ts) describes the deployment for
[Alchemy](https://alchemy.run):

- The stage `prod` is the Worker `sous-vide-guide`:
  [sous-vide-guide.kattcorp.workers.dev](https://sous-vide-guide.kattcorp.workers.dev).
  Alchemy refuses to delete it (`protect`).
- Any other stage is a [Worker Preview](https://alchemy.run/cloudflare/compute/previews)
  of that Worker, named after the stage. It has its own URL and never takes
  production traffic.
- What is deployed is recorded in the account's `alchemy-state-store` Worker,
  which every project in the account shares.

[Pushes and pull requests deploy it](../../README.md#cloudflare-deploys). Production
refuses to deploy without `VITE_SENTRY_DSN`, or Sentry would silently go quiet.

### Domain

`sous-vide.katt.dev` is set up by hand
([never in `alchemy.run.ts`](../../README.md#cloudflare-deploys)). `katt.dev` is
still at Vercel, and a Worker only serves names of a zone in its account, so
the zone `marvetta.com` takes it in:

- In Cloudflare, on that zone: the custom hostname `sous-vide.katt.dev`, the
  fallback origin `saas.marvetta.com` (`AAAA 100::`, proxied: an address that
  answers nothing), and the Worker route `sous-vide.katt.dev/*` to
  `sous-vide-guide`.
- In Vercel's DNS: a CNAME `sous-vide` to `saas.marvetta.com`, and a CNAME
  `_acme-challenge.sous-vide` that lets Cloudflare renew the certificate.

Once `katt.dev` itself is at Cloudflare, this becomes a custom domain of the
Worker, and all of the above goes.

### The running app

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
- **Sentry** (project `personal-sous-vide-guide`, see
  [`packages/sentry`](../../../packages/sentry/README.md)) gets the data below
  when `VITE_SENTRY_DSN` is set, without personal data (`redactPersonalData`). No
  source maps are uploaded, so stack traces are minified.

| From                          | What                                                                                                | How                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The browser                   | Errors, the router's caught errors, traces (not its `console`)                                      | `src/instrument.client.ts`                                           |
| The Worker (server rendering) | Errors, traces, and every `console` line as [Sentry Logs](https://trpclabs.sentry.io/explore/logs/) | `src/instrument.server.ts`, `wrapFetchWithSentry` in `src/server.ts` |
