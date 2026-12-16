# `@marvetta/web`

TanStack Start app with Paraglide (`en-GB` base, `sv`). The rules shared by
every web app are in [`projects/`](../../README.md); deploy notes are in
[the project README](../README.md).

Run `pnpm dev-marvetta` from the repo root to serve it at
[localhost:3003](http://localhost:3003).

## Layout

- `/` ([`src/routes/index.tsx`](src/routes/index.tsx)) renders the
  presentational `ComingSoonView`
  ([`src/components/coming-soon.tsx`](src/components/coming-soon.tsx)),
  whose last section is the waitlist, styled as a start list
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
