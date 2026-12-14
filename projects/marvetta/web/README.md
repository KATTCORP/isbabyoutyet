# `@marvetta/web`

TanStack Start app with Paraglide (`en-GB` base, `sv`). The rules shared by
every web app are in [`projects/`](../../README.md); deploy notes are in
[the project README](../README.md).

Run `pnpm dev-marvetta` from the repo root to serve it at
[localhost:3003](http://localhost:3003).

## Layout

- One route, `/` ([`src/routes/index.tsx`](src/routes/index.tsx)), renders
  the presentational `ComingSoonView`
  ([`src/components/coming-soon.tsx`](src/components/coming-soon.tsx)).
- Copy is in `messages/{en-GB,sv}.json` (Paraglide `m.*`). The contact
  address and canonical origin are in [`src/lib/site.ts`](src/lib/site.ts).
- **Locale** comes from the `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
  (`en*` → `en-GB`, `sv*` → `sv`, see `src/lib/map-language-tag.ts`), then
  `en-GB`. The header's language buttons persist the choice in the cookie
  without a reload (`setLocaleInPlace`) and invalidate the router so the root
  `beforeLoad` pushes the new locale through route context.
- **Color mode** is `next-themes` (set up in `__root.tsx`) with the shared
  `ModeToggle`; brand tokens for light and dark are in `src/styles/app.css`.
- The favicon is a single SVG (`public/favicon.svg`). There is no web app
  manifest, service worker or PNG icon set yet.
