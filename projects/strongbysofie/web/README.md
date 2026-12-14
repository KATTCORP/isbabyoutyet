# `@strongbysofie/web`

TanStack Start app with Paraglide (`sv` base, `en`). The rules shared by every
web app are in [`projects/`](../../README.md); deploy notes and domain terms
are in [the project README](../README.md).

Run `pnpm dev-sofie` from the repo root to serve it at
[localhost:3004](http://localhost:3004) next to the local Convex backend.
`pnpm setup-dev` (run by `predev` when `.env.local` is missing) copies
[`.env.example`](.env.example).

## Layout

- One page, `/` ([`src/routes/index.tsx`](src/routes/index.tsx)). Copy is in
  `messages/{sv,en}.json` (Paraglide `m.*`), written in Sofie's own voice:
  warm, "du", exclamation marks, emoji as section markers.
- **Locale** comes from the `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
  (any `en-*` → `en`, `sv*` → `sv`, see `src/lib/map-language-tag.ts`), then
  `sv`. The header button flips language without a reload
  (`setLocaleInPlace`). Server HTML is cached on Vercel's CDN per locale
  (`src/lib/cdn-cache.ts`, `src/lib/locale-cache-key.ts`, from Sous Vide
  Guide).
- **Build env:** `vite build` calls `parseBuildEnv`
  ([`src/lib/build-env.ts`](src/lib/build-env.ts)) first and fails naming
  every missing variable. `vite dev` does not check.
