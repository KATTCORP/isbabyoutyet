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
