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
  `ModeToggle`. Each brand defines its light and dark tokens (see below).
- The favicon is a single SVG (`public/favicon.svg`). There is no web app
  manifest, service worker or PNG icon set yet.

## Brand directions

The coming-soon page can wear one of several candidate brand identities, so
we can compare them on a preview before choosing one:

| Key     | Direction                                             | View                                                   |
| ------- | ----------------------------------------------------- | ------------------------------------------------------ |
| `plum`  | The look marvetta.com launched with; the default      | [`coming-soon.tsx`](src/components/coming-soon.tsx)    |
| `punch` | A stamped ten-class card on a cobalt page             | [`punch/`](src/components/brands/punch/punch-view.tsx) |
| `chalk` | The studio chalkboard: the week in coloured chalk     | [`chalk/`](src/components/brands/chalk/chalk-view.tsx) |
| `lap`   | A stopwatch sweeping to 0:30 over running-track lanes | [`lap/`](src/components/brands/lap/lap-view.tsx)       |
| `weave` | The premium one: a handwoven studio mat               | [`weave/`](src/components/brands/weave/weave-view.tsx) |
| `today` | A tear-off calendar on the studio wall                | [`today/`](src/components/brands/today/today-view.tsx) |

- **Tokens** live in one typed object per brand in
  [`src/lib/brands.ts`](src/lib/brands.ts): light and dark palettes, fonts,
  radius, theme colour, favicon (`public/brands/<key>.svg`), the motif's own
  colours (`motif`, emitted as `--<key>-*`) and its stylesheet. The root route
  renders `brandStyleSheet()` into a `<style>` scoped to
  `<html data-brand="<key>">`, so the shadcn variables (`--background`,
  `--primary`, …) and `@workspace/ui` follow the brand. Applying the chosen
  brand to the rest of the product means keeping its object and deleting the
  others. Each brand's layout is its view in `src/components/brands/<key>/`;
  its motif and motion are the `<key>.css` beside it, which the root head
  links (via `?url`) only while that brand is showing, so a page loads one
  brand's CSS. Logo marks are in
  [`marks.tsx`](src/components/brands/marks.tsx). Motion stops under
  `prefers-reduced-motion`, and every brand has a light and a dark scheme.
- **Choosing one:** `?brand=<key>` picks a brand and saves it in the
  `MARVETTA_BRAND` cookie for a year, so it sticks after the parameter is
  gone. The root `beforeLoad` resolves it (`chooseBrand` in
  [`brand-choice.ts`](src/lib/brand-choice.ts)): on the server for the first
  request (reading the request cookie and setting `Set-Cookie`), in the
  browser after that (`document.cookie`). The first HTML is already in the
  right brand, so nothing flashes. The cookie store comes in through router
  context (`getRouter`), so tests pass an in-memory one.
- **Picker:** a floating switch in the bottom-right corner
  ([`brand-picker.tsx`](src/components/brand-picker.tsx)) links to each
  `?brand=` without reloading the page.
- **Production gate:** `vite.config.ts` defines the build-time constant
  `BRAND_PICKER` from `VERCEL_ENV` (`brandPickerEnabled` in
  [`brand-env.ts`](src/lib/brand-env.ts)). It is `false` only when
  `VERCEL_ENV=production`, so marvetta.com ignores `?brand=` and the cookie,
  always renders Plum and never shows the picker. Previews, `vercel dev`,
  `pnpm dev` and local builds have it on. `vitest.config.ts` sets it to
  `true`; tests of the off state pass `enabled: false` explicitly.
- **Fonts** for every brand are imported in `app.css`, but they only declare
  `@font-face` rules: a browser downloads a font only when the page uses it,
  so production fetches Plum's fonts alone.
