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

- `/` ([`src/routes/_marketing/index.tsx`](src/routes/_marketing/index.tsx))
  is the marketing landing (see [Marketing site](#marketing-site)) for
  visitors past the launch gate. Gated visitors without early access get
  the presentational `ComingSoonView` instead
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
- `/{slug}` is a studio's public site; see [Studio site](#studio-site).
- Copy is in `messages/{en-GB,sv}.json` (Paraglide `m.*`); every new string
  goes in both. The contact address and canonical origin are in
  [`src/lib/site.ts`](src/lib/site.ts).
- **Locale** (outside studio pages, which use the studio's language) comes from the `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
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
  `ModeToggle` (`@workspace/ui-patterns/mode-toggle`); the app's tokens for light and dark are in `src/styles/app.css`,
  the marketing site's brand tokens in `src/styles/marketing.css`.
- The favicon is a single SVG (`public/favicon.svg`); `public/og.png` is the
  1200×630 sharing card. There is no web app manifest, service worker or PNG
  icon set yet.

## Marketing site

Marvetta's own pages, selling it to coaches, in a pathless layout
([`src/routes/_marketing/`](src/routes/_marketing/)) with a sticky nav (a
`<details>` menu on phones), the language switch and a footer with every
link. Views are in [`src/components/marketing/`](src/components/marketing/);
every top-level path is in `RESERVED_HANDLES`.

| Route                                      | What                                                                                                                                                                                                                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                        | Landing: hero over the product, who it's for, how it works in three steps, a feature grid (studio page and themes, booking, schedule, waiting lists, clients, calendar, languages), the live demo, a quote from a fictional coach, pricing and FAQ teasers, the closing call to action |
| `/features`                                | The tour, a section per feature beside the real component, the six-theme gallery, and what's coming                                                                                                                                                                                    |
| `/pricing?price=&bookings=&founding=`      | No monthly fee, the fee per paid booking (`DEFAULT_FEE_BASIS_POINTS` from the backend), founding coaches, a fee calculator whose inputs live in the URL ([`pricing.ts`](src/lib/pricing.ts)), what's included. **Draft copy** until the owner confirms the numbers                     |
| `/demo`                                    | Guided tour: the demo studio (Norrsken, live at `/norrsken-studio`), the coach's side, the booking flow; on dev and previews (`hasDemoLogin`) a test-account picker that signs in                                                                                                      |
| `/faq`                                     | Questions in groups, each a native `<details>`                                                                                                                                                                                                                                         |
| `/help?q=`, `/help/$slug`                  | Help centre: categories and search over titles and summaries ([`help-search.ts`](src/lib/help-search.ts)); an article with its contents and what to read next                                                                                                                          |
| `/about`, `/contact`, `/terms`, `/privacy` | The story, ways to reach us, and the legal texts (marked as drafts on the page)                                                                                                                                                                                                        |
| `/invite?waitlist=`                        | "Request an invite": the start list (waitlist) in the coach lane, beside why it's invite-only; posts to `/invite` and lands in the `waitlist` table                                                                                                                                    |
| `/robots.txt`, `/sitemap.xml`              | Crawling allowed everywhere (so crawlers see each page's `noindex`); the sitemap lists only `/` while gated, then every marketing page, help article and claimed studio handle ([`robots.ts`](src/lib/robots.ts), [`sitemap.ts`](src/lib/sitemap.ts))                                  |

- **Brand tokens.** Every colour, font, radius and shadow the marketing site
  uses is a CSS variable at the top of
  [`marketing.css`](src/styles/marketing.css) (`--mk-*`, light and dark), on
  `[data-marketing]`, exposed to Tailwind as `bg-mk-paper`, `text-mk-ink`,
  `font-mk-display`, `rounded-mk-lg`… To try another brand direction, swap
  those two blocks (and the font imports if the fonts change). It is Lap,
  the coming-soon page's brand: cream, ink, tartan red and lime; Archivo
  condensed italic caps (`.mk-display`) and JetBrains Mono eyebrows; tight
  corners and hard offset shadows. The landing reuses the coming-soon
  page's pieces: the stopwatch in the hero, the selling steps as track
  lanes, and the start list (`WaitlistSection`) to close.
- **Product shots are the product.** [`product-shots.tsx`](src/components/marketing/product-shots.tsx)
  renders the real components (the themed studio hero and session cards, the
  booking step, `DashboardView`, `WeekView`, `ClientsView`, the booking link)
  with the fixture studio in [`src/content/showcase.ts`](src/content/showcase.ts),
  inside [`device-frame.tsx`](src/components/marketing/device-frame.tsx). A
  frame is one image to assistive tech (`role="img"` and a label, its inside
  `aria-hidden` and `inert`). On wide screens a browser frame lays the page
  out wider and zooms it down (`--mk-zoom`), so the component's own
  breakpoints still match the viewport; on a phone it shows the phone layout.
  The booking step is shared with the real dialog through `BookingStepPreview`.
- **Content modules.** Long-form copy is plain bilingual data in
  [`src/content/`](src/content/), not catalogue keys: help articles (one
  module each in [`src/content/help/`](src/content/help/), listed in
  `index.ts`; headed sections of paragraphs, steps, lists, tips and notes),
  the FAQ (`faq.ts`), the about page (`about.ts`) and the legal drafts
  (`legal.ts`). Short UI copy stays in `messages/*.json` (`mk_*`).
  [`content.test.ts`](src/content/content.test.ts) checks both languages,
  section ids and links between articles.
- **SEO.** Each page sets its title, description, Open Graph tags (with
  `/og.png`, `summary_large_image`) and one canonical URL
  ([`marketing-seo.ts`](src/lib/marketing-seo.ts)); the root leaves its own
  canonical out. The language is a cookie, so a page has one URL.
- **Motion.** Rise-ins on load, gently floating shots, a drifting
  discipline strip and scroll-linked reveals where the browser supports
  `animation-timeline`; all stop under `prefers-reduced-motion`.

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
  `@workspace/ui-patterns/form-guard` registration, and a toast for a failed submit. The
  views in `src/components/auth/` take their flow as a prop, so tests render
  them under a memory router without an auth client.
- Auth pages are `noindex`; `/_auth` pages are also `private, no-store`.

## Manage app

Everything a signed-in coach does, under `/studio`. Components are in
[`src/components/manage/`](src/components/manage/) (presentational `…View`s
with data and handlers as props); routes in
[`src/routes/_auth/studio/`](src/routes/_auth/studio/).

| Route                                                                                          | What                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/studio`                                                                                      | Where sign-in lands: redirects to the coach's first studio, or to onboarding without one                                                                                                                                                                                                                                                                                             |
| `/studio/new`                                                                                  | Onboarding: name, main language, time zone, currency, beside a live page preview and the address we'll suggest; also "New studio" from the switcher                                                                                                                                                                                                                                  |
| `/studio/$studioId`                                                                            | Shell (sidebar on desktop; top bar and tab bar on a phone; studio switcher; account menu with language and sign out) around the **overview**: greeting, today, revenue / bookings / attendance / fill, coming up, waiting lists, new clients, the public page, a booking-paused banner and a claim-your-address card                                                                 |
| `/studio/$studioId/welcome?handle=`                                                            | Onboarding's last step, over the new overview: claim the suggested handle (or another) with a live check                                                                                                                                                                                                                                                                             |
| `/studio/$studioId/schedule?view=week\|list\|past&week=`                                       | Week grid (any `week` date snaps to its Monday), the next 35 days, or past sessions page by page                                                                                                                                                                                                                                                                                     |
| `…/schedule/$sessionId`                                                                        | Session panel over the schedule (keeps its search): roster with attendance from the session's start (optimistic; before it, when each person booked), mark paid, the waiting list with promote                                                                                                                                                                                       |
| `…/schedule/$sessionId/cancel`, `…/schedule/$sessionId/bookings/$bookingId/cancel`             | Cancel the whole session (reason, everyone refunded), or one booking with a full / partial / no refund                                                                                                                                                                                                                                                                               |
| `…/schedule/$sessionId/orders/$orderId/cancel`, `…/clients/$customerId/orders/$orderId/cancel` | Cancel the rest of an order (a course client who leaves), from a course booking's menu or the client panel's orders: the unused sessions' share, everything left, another amount or nothing back ([`-cancel-order.tsx`](src/routes/_auth/studio/$studioId/-cancel-order.tsx))                                                                                                        |
| `/studio/$studioId/offerings?show=current\|archived`                                           | Offerings grouped by kind, drafts after published                                                                                                                                                                                                                                                                                                                                    |
| `…/offerings/new/$kind`, `…/offerings/$offeringId`                                             | The editor panel (a tab per language for a bilingual studio, plain fields for one language; price, spots, length, level, tags as chips, weekly rule), publish / move to drafts / archive, and a course's or PT's dated sessions                                                                                                                                                      |
| `/studio/$studioId/clients?q=&sort=`                                                           | Clients with lifetime value, bookings and last visit; search and sort run on the loaded rows                                                                                                                                                                                                                                                                                         |
| `…/clients/$customerId`                                                                        | Client panel: history (linking to sessions), orders, queue places and private notes                                                                                                                                                                                                                                                                                                  |
| `/studio/$studioId/settings`, `/address?handle=`, `/look`, `/website`, `/booking`              | Studio details (name, the page's languages and main language, time zone, currency with a "nothing is converted" warning) and location; claim or rename the handle (live check, old links redirect); theme and accent with a live preview; bio, highlights, FAQ and testimonials in the studio's languages (list items fold to their titles); cancellation window and pausing booking |

- **URLs use the studio's Convex id**, not its slug. Id segments must have
  Convex's shape ([`ids.ts`](src/lib/ids.ts)), so `/studio/clients` is a
  404 before any loader asks the backend. The id never changes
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
- **Design.** Lap's cream surface with ink app actions (the shadcn tokens in
  `app.css`), and
  the studio's own accent for personal touches: its mark, the active nav
  item, fill bars, highlights. `data-accent="{key}"` sets
  `--studio-accent` (`bg-studio`, `bg-studio-soft`, `text-studio-ink`), and
  `data-studio-theme="{key}"` styles the page preview; both live in
  [`app.css`](src/styles/app.css). Archivo throughout, JetBrains Mono for
  labels and numbers; generous panels
  (`rounded-2xl`), quiet borders, short rise-in and fill animations that
  respect reduced motion.

## Studio site

A studio's own public site at `marvetta.com/{slug}`: where anyone browses
the schedule and books. Components are in
[`src/components/site/`](src/components/site/), routes in
[`src/routes/$handle/`](src/routes/$handle/), the pure rules in
[`studio-site.ts`](src/lib/studio-site.ts).

| Route                                         | What                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/$handle`                                    | Layout + home: themed hero, the next bookable sessions, offerings grouped as classes / courses / PT, bio and "what to expect", testimonials, FAQ, where and how to find the studio, contact; a sticky **Book** bar on phones                                                                                    |
| `/$handle/schedule?week=0…5`                  | The next six weeks a week at a time, by day: spots left, full → waiting list, cancelled struck through with the reason, a course's dates pointing to the course                                                                                                                                                 |
| `/$handle/$offeringId`                        | One offering: description, price, length, level, group size, its dates (a class's next sessions, every date of a course), and **Book**                                                                                                                                                                          |
| `…/$offeringId/book?session=&place=&problem=` | The booking step as a dialog over the offering: what you book, name + email + an unticked marketing box, one button. A booking inside the cancellation window says up front that it can't be cancelled online. Full → the waiting list (`place` shows your number); a refusal is explained in place (`problem`) |
| `/$handle/booking/$token`                     | The booking link: the confirmation (`?new=true`), dates with Google Calendar links, **Add to calendar** (`.ics`), where, payment, the refund rule in plain words, and the link itself; private and never indexed                                                                                                |
| `…/booking/$token/cancel?problem=`            | "Cancel this booking?" with what comes back; a cancellation outside the window is explained in place                                                                                                                                                                                                            |
| `/api/bookings/$token/calendar`               | The booking's `.ics` file (every session of a course in one file), built with the backend's `buildIcs`, in the client's language                                                                                                                                                                                |

- **The catch-all.** App routes match first; `/$handle` takes the rest. Every
  top-level route must be in `RESERVED_HANDLES`
  ([`reserved-handles.test.ts`](src/routes/reserved-handles.test.ts) fails
  otherwise). The layout's loader resolves the slug with `publicStudio.page`:
  unknown is a styled 404, an old handle, a claimed placeholder id or the
  handle in other letter case is a 301 to the studio's address (the rest of
  the path and the search kept). Child loaders read `page` too (one request)
  beside their own query, and `publicStudio.schedule` takes the slug, so
  nothing waits for a studio id.
- **Offerings are addressed by id.** Offerings have no slug: titles are in
  two languages and can be renamed, while the id never changes, so a shared
  link keeps working. The backend takes the id as a string from the URL and
  answers null for anything that isn't a published offering (a 404 inside
  the site); one of another studio is a 404 too.
- **Language.** A studio writes its page in one language or both
  (`studios.languages`). Studio pages render in the language the visitor
  picked with the switch in the header (the `PARAGLIDE_LOCALE` cookie, read
  through `context.localeChoice`) when the studio writes in it, else the
  studio's main one (`studioLocale`); `Accept-Language` doesn't count here.
  The switch shows only for a bilingual studio, so a single-language page
  is in that language throughout, buttons and dates included, whatever the
  visitor's cookie says. Booking links and the `.ics` file follow the same
  rule (the client's language if the studio has it). Copy is passed that locale explicitly (`m.key({}, { locale })`,
  `formatMoneyIn`, `localizedIn`), so a page never mixes languages; a blank
  side of coach-written text falls back to the other. Money is the studio's
  currency written the visitor's way (1 600 kr, SEK 1,600, £18); a booking
  link shows the order's own currency, which stays what it was paid in after
  the studio changes currency.
- **Time.** Sessions show on the studio's clock; when the visitor's browser
  is in a zone that reads differently, the visitor's time goes beside it
  ("18:30 Stockholm · 12:30 your time"), from
  [`useViewerTimeZone`](src/lib/use-viewer-time-zone.ts) (null on the server
  and during hydration).
- **Booking states.** A paused studio shows a banner and its buttons say
  "Booking paused"; the step says so instead of asking anything. A demo
  studio (`studio.demo`) books for real, and says so in plain words: its
  banner, the booking step, the waiting-list confirmation and the booking
  link each say that bookings are wiped every night and no email is sent.
  One email gets a few bookings there a day (`DEMO_LIMIT_REACHED`). Refusals (`SESSION_FULL`, `ALREADY_BOOKED`,
  `ALREADY_ON_WAITLIST`, `COURSE_STARTED`, `CANCELLATION_WINDOW_PASSED`, …)
  go in the URL and the dialog explains them, with the next step when there
  is one. Payment is at the studio until Stripe arrives.
- **SEO.** Each page sets its title, description, Open Graph tags and one
  canonical URL on the handle (the root leaves its own canonical out); the
  home page adds JSON-LD for the studio and its next sessions. A studio still
  on its placeholder id is `noindex`; booking links are `noindex` and
  `private, no-store`.

### Themes

`studios.theme` and `studios.accent` are keys (`THEME_KEYS`, `ACCENT_KEYS` in
the backend's `studioOptions.ts`); the web owns how each looks. A theme is
**data**: a token object in [`studio-theme.ts`](src/lib/studio-theme.ts),
checked by `themeTokensSchema`, that only picks from closed lists:

| Token                                   | What it picks                                                                                                                                                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scheme`                                | `light` or `dark` (forms, scrollbars, and the forced colour mode)                                                                                                                                                                                       |
| `palette`                               | Roles (`bg`, `surface`, `sunken`, `ink`, `muted`, `line`, `heroBg`, `heroInk`, `heroMuted`, `headerBg`, `headerInk`), each a swatch key from `SWATCHES` or an accent role (`accent`, `on-accent`, `accent-ink`, `accent-soft`); `bg` is always a swatch |
| `accentSoft`                            | How much accent tints `accent-soft` (`faint`, `soft`, `strong`)                                                                                                                                                                                         |
| `fonts`                                 | `display`, `body`, `label`, `note` from the `FONTS` allowlist (self-hosted, imported in `studio-site.css`)                                                                                                                                              |
| `display`, `label`                      | Case, italic, tracking and scale from short enums                                                                                                                                                                                                       |
| `radius`, `buttons`, `border`, `shadow` | Corner size, button shape (`pill`, `match`, `square`), edge weight, shadow style (`soft`, `sticker`, `offset`, `offset-accent`, `glow`, `none`)                                                                                                         |
| `motif`                                 | The hand-made part: the hero's composition and the touches on cards, tickets and the booking step                                                                                                                                                       |
| `pattern`                               | The ground's texture (`dust`, `grain`, `halftone`, `tiles`, `sparkle`, `weave`, `none`)                                                                                                                                                                 |

`studioThemeAttributes({ accent, theme })` turns it into what a themed element
carries: `data-studio-theme`, `data-accent`, `data-scheme`, `data-motif`,
`data-pattern` and a `style` with every `--site-*` custom property as a
concrete value. Studio pages spread it on `<body>` (in `__root.tsx`, from the
layout's loader), so portalled dialogs are themed too; previews spread it on
their own box. [`studio-site.css`](src/styles/studio-site.css) never reads a
theme key: it styles motifs and patterns, so any palette works with any
motif. Because nothing in a token object is raw CSS, a colour or a font name,
a later "remix my theme" can let a model emit a token object, validate it
with the schema and store it, without ever running its CSS.

Components read only the variables and a few hooks: `site-display`,
`site-label`, `site-note` (the motif's handwriting), `site-card`,
`site-session` + `site-stub` (a session card and its torn-off foot),
`site-offering`, `site-step-top` (the booking step), `site-ticket` (the
booking link), `site-header`, `site-footer`. Each motif has its hero in
[`site-hero.tsx`](src/components/site/site-hero.tsx) and drawn parts in
[`site-motifs.tsx`](src/components/site/site-motifs.tsx):

| Theme                         | Motif       | Look                                                                                                                                                                                                                  |
| ----------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sunrise` (Sunrise Mat)       | `sunrise`   | A striped half-sun rising over yoga-mat stripes, a die-cut city sticker, a note in Caveat; Fraunces (soft) with Nunito, big radii, mat-stripe tops on offerings. Yoga, pilates, mum-and-baby                          |
| `chalkboard` (Chalkboard)     | `chalk`     | Dark slate in a wood-grain header, Cabin Sketch type with a chalk underline that draws itself, freehand card borders, magnets on session cards, a chalk ledge footer. Strength, PT, martial arts                      |
| `fightnight` (Fight Night)    | `fightbill` | A stadium fight bill: Anton with an accent misprint, Alfa Slab billing, turning rays and halftone, a wobbling starburst, a marquee of what's on, ticket stubs with punched notches, "Full" as a rubber stamp          |
| `riso` (Riso Zine)            | `riso`      | Two plates (blue ink and the accent) printed out of register, Bricolage Grotesque and Space Mono, a halftone blob, masking tape on cards, a cut-here line, a highlighter swipe, a torn footer. Dance crews, run clubs |
| `pool` (Pool Tiles)           | `lanes`     | Tiled ground, water with moving caustics, bobbing lane ropes, the black T on the floor, a deck stencilled "1.2 M", stencilled lane numbers on offerings. Swimming, aqua fit                                           |
| `botanical` (Botanical Press) | `linocut`   | Lino-cut sprigs stamped in the accent (with ink texture) that sway, a seal that presses down, a kraft price tag, seed-packet cards with a pinked flap. Yoga, breathwork, calm studios                                 |
| `stage` (Stage Lights)        | `marquee`   | A dance hall: velvet and curtain folds, a sign framed in chasing bulbs, sweeping spotlights, Limelight type with a glow, admit-one tickets with punched corners. Dance, barre, pole                                   |

**Contrast.** Swatches and the site's own accent swatches (`ACCENT_SWATCHES`:
a fill, the text on it, accent text for light and for dark grounds) are
OKLCH values in the token module, and
[`studio-theme.test.ts`](src/lib/studio-theme.test.ts) checks every text role
on every ground it sits on for every theme with every accent at WCAG AA
(4.5:1), using [`color.ts`](src/lib/color.ts). A new swatch or theme that
fails it fails the build.

A studio page ignores the visitor's OS colour mode: the root forces
`next-themes` to the theme's own (`studioColorScheme`, from the tokens'
`scheme`), so a light theme's inputs never turn grey. The booking and cancel
dialogs use the theme's button (`site-button`, through `SiteSubmitButton`),
input shape and card edge; fields keep a visible edge even in a theme whose
cards have none (`--site-field-border`).

The manage app's previews draw the same tokens, classes and motif art
(`StudioPreviewCard`; `compact` is a tile in the Look picker, where every
theme shows live in the studio's accent), so they can't drift from the real
pages. Every animation sits behind `prefers-reduced-motion: no-preference`;
without it the page is complete and still.

**Trying a theme on a demo.** A demo studio
(`PublicStudio.demo`: the Norrsken demo everywhere, Kraft and Hannah on
previews and locally) takes `?theme=` and `?accent=`
([`theme-preview.ts`](src/lib/theme-preview.ts)): the `/$handle` loader
renders that view in the asked-for look, server-side, so there's no flash,
and saves nothing. Unknown keys are ignored, and so are both params on a
coach's own studio. `retainSearchParams` keeps them on every link and
navigation inside the site (home, schedule, offering, booking step,
booking link). Such a studio also floats a **Try a theme** pill
([`theme-switcher.tsx`](src/components/site/theme-switcher.tsx), in
Marvetta's own brand): a popover from `sm` up, a sheet on phones, hidden in
print. Its themes and swatches are links that set the params, so a look can
be shared and back and forward step through the tries. The `/features`
theme gallery links each theme to the demo in it, e.g.
[`/norrsken-studio?theme=riso&accent=teal`](http://localhost:3003/norrsken-studio?theme=riso&accent=teal).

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
(`fixedClockResource()`); [`publicFixtures.ts`](src/test/publicFixtures.ts)
is its public side (`answerPublicStudio(session, publicWorld())`, plus
`hannahWorld()`), registered with `session.answerPublic`, which answers
signed out too. Better Auth's requests are answered by
`stubAuthServerResource`.
The marketing pages are tested through the whole app too
([`_marketing/marketing.test.tsx`](src/routes/_marketing/marketing.test.tsx));
the long landing page is slow to query by role, so those tests look links up
by address. The backend's own tests cover the invite check against a real
(in-memory) Convex.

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
