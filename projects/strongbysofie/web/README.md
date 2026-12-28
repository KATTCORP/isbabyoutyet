# `@strongbysofie/web`

TanStack Start app with Paraglide (`sv` base, `en`). The rules shared by every
web app are in [`projects/`](../../README.md); deploy notes and domain terms
are in [the project README](../README.md).

Run `pnpm dev-sofie` from the repo root to serve it at
[localhost:3004](http://localhost:3004) next to the local Convex backend.
`pnpm setup-dev` (run by `predev` when `.env.local` is missing) copies
[`.env.example`](.env.example).

## Layout

- The home page, `/` ([`src/routes/index.tsx`](src/routes/index.tsx),
  [`HomeView`](src/components/home/home-view.tsx)). It
  loads the public courses. With a course that is `open` or `full` it lists
  the bookable ones in its first screen (each row a "Boka" straight to the
  course's booking form, pressed flat when tapped and with a spinner while
  the form loads), and shows every open or full course once with the places
  left on each day and its own "Boka" to the same form.
  With none (production's state until Sofie opens a course) it is the page
  that says what the training is and that booking is an email or an
  Instagram message to her.
  The first screen is Sofie's mammaträning clip, full width and bright
  (nearly as shot, a touch warmer): only a short warm shade behind the
  header and the big logo, the line on a blush strip, and the way to book
  on a cream card with an ink edge, so the group stays clear. The clip
  ([`ReelVideo`](src/components/reel-video.tsx)) has no controls and starts
  loading from the HTML; until its first frame is in, the poster's colours
  (an 18 by 32 pixel WebP inlined in [`photos.ts`](src/lib/photos.ts))
  fill the frame, blurred, and the clip fades in over them. Reduced motion
  gets the sharp poster and no clip. The header
  laid over its top shows no logo of its own, so there is one logo up there.
  Where CSS can tie an animation to scrolling (Chrome and Edge 115+,
  Safari 26+) and motion is welcome, the header stays at the top and a
  drawn copy of the big logo, laid exactly over it, shrinks into the bar as
  you scroll; it is a link back to the top (`#top`). Firefox, older
  browsers and reduced motion get the plain version.
  "Så tränar vi" shows mammaträning and tjejpasset side by side (stacked on
  a phone), each in Sofie's words, linking to its first bookable course
  when there is one.
- **One header** on every public page,
  [`SiteHeader`](src/components/site-header.tsx): the logo at the bar's
  left end, the home page's sections and "Boka nu" (from `lg` and `sm` up),
  and the language. Below `lg` a menu button at the bar's right end opens
  "Hem" (the top of the home page, `#top`, or `/` from elsewhere) and the
  same sections in a cream, ink-edged card that drops from the top
  (shadcn's `Sheet` with `side="top"`, as tall as its links and scrolling
  when the screen is shorter). It drops in with a little overshoot and its
  links follow a beat apart, over a dimmed, blurred backdrop: about 250ms
  in, 120ms out, only a fade with reduced motion (`.site-menu` in
  `site-header.css`). Escape or the close button
  closes it and puts the focus back on the button; so does a press
  outside, where the browser can focus without scrolling. Picking a
  section closes it and leaves the focus where the jump put it. It keeps
  the focus in but doesn't lock the page (`modal="trap-focus"`), so the
  jump isn't undone as the menu closes. Elsewhere it is home's docked
  header from the start, kept at the top as you scroll, with the logo and sections leading to the
  home page (`/#faq`, …). Its height, padding, background, rule and the
  logo's size and place are one set of variables in
  [`site-header.css`](src/components/site-header.css), which the docking
  animation also ends on, so the bar is the same on every page.
- The booking form, `/book/$slug` ([`src/routes/book/$slug.tsx`](src/routes/book/$slug.tsx),
  [`BookingPageView`](src/components/booking/booking-page-view.tsx)). See
  [Booking](#booking).
- **Search and sharing:** search engines may list the home page and every
  public course's page (`/book/<slug>`) until the course is over; then the
  page says `noindex, follow`, so a search finds one that can be booked.
  Every other page says `noindex` itself.
  - [`src/lib/seo.ts`](src/lib/seo.ts) makes both pages' `<head>`: title and
    description (a course's leads with when, how long and the price), a
    canonical link, and Open Graph and Twitter tags with the page's own
    [share image](#share-images).
  - Each page has an address per language: the bare one is Swedish to a
    crawler, and `?lang=en` is English. The canonical link follows the
    language the page is in, and `hreflang` links on both (and in the
    sitemap) name both. Any other query is left out of it. A course whose
    English texts repeat the Swedish (`isTranslated`) has only the bare one.
  - [`src/lib/structured-data.ts`](src/lib/structured-data.ts) makes their
    schema.org JSON-LD. Home: the site and Strong by Sofie (address, contact,
    the fixed picture `public/photos/og.jpg`). A course: an `Event` with its times, place and prices, which is also a
    `CourseInstance` of a `Course` when it is more than one class, and
    breadcrumbs. It holds only what the site knows, and never the places
    left, which change with every booking.
  - `/sitemap.xml` ([`src/lib/sitemap.ts`](src/lib/sitemap.ts)) lists the
    home page and the courses that aren't over, in both languages, read
    from Convex. If that
    read fails so does the request: a sitemap without its courses would say
    they are gone.
  - `/robots.txt` ([`src/lib/robots.ts`](src/lib/robots.ts)) opens only
    those pages, the sitemap, the files they are drawn with and the share
    images (`/og/`). It names no other page.

  Check a page with Google's
  [Rich Results Test](https://search.google.com/test/rich-results).

- **Theme:** one look for the whole site, in
  [`src/styles/app.css`](src/styles/app.css): the palette is registered as
  Tailwind colours (`bg-blush`, `text-ink`, `bg-paper`, …) and mapped onto
  the shadcn tokens (`--background`, `--primary`, `--muted-foreground`,
  `--border`, …), so sign-in, admin and "page not found" match the home
  page. Pages style themselves with Tailwind utilities and those tokens; a
  light page is `surface-cream`, `surface-paper` or `surface-blush`, which
  re-inks the same tokens for black type. Shared class strings (buttons,
  headings, small capitals) are in
  [`src/components/site-ui.tsx`](src/components/site-ui.tsx). Plain CSS
  is kept for what utilities can't say well: the first screen's shades and
  the header with its scroll-driven logo (`site-header.css`). The fonts (Jost, Barlow Condensed, Mr Dafoe) are
  self-hosted `@fontsource` packages.
- **Light and dark:** the black pages are the same in both. In the dark
  theme the light pages go dark too, each in a warm dark of its own (cream
  a warm coal, paper a lighter espresso, blush a dusky rose, ink bone), and
  the things you press on them go blush: the surface utilities re-ink the
  palette under the `theme-dark:` variant, so `text-ink`, `border-ink`,
  `bg-blush` and `bg-field` follow without classes of their own. The header has the shared
  `ModeToggle` from `@workspace/ui-patterns/mode-toggle` beside the language link: a sun or
  moon (the theme shown now) that opens a menu of Ljust, Mörkt and
  Enhetens inställning, the current one checked, in Sofie's words through
  its `labels` prop. The theme is `next-themes`, as in the other apps: the
  pick is kept in `localStorage`, and its script, the first thing in
  `<body>`, puts it, or on auto the device's setting, on
  `<html data-theme>` before the first paint, so nothing flashes, and auto
  follows the device live. It leaves `color-scheme` alone
  (`enableColorScheme={false}`): each surface sets its own. Without
  JavaScript the page is light. Safari drops storage written by script
  after 7 days without a visit, so a pick there lasts a week from the
  last visit. The server never reads the pick, so the CDN
  still shares one copy per locale. The admin and sign-in are dark in both
  and have no theme menu; only the admin's course preview changes.
- Copy is in
  `messages/{sv,en}.json` (Paraglide `m.*`), written in Sofie's own voice:
  warm, "du", exclamation marks, emoji as section markers.
- **Locale** comes from the address when it names one (`?lang=en` or
  `?lang=sv`, on every page:
  [`src/lib/address-locale.ts`](src/lib/address-locale.ts)), then the
  `PARAGLIDE_LOCALE` cookie, then `Accept-Language`
  (Paraglide's `preferredLanguage`: any `en-*` → `en`, `sv-*` → `sv`), then
  `sv`.
  - The header's language toggle
    ([`locale-switcher.tsx`](src/components/locale-switcher.tsx)) is a link
    to the page itself with the other language's `?lang=`, so it works in a
    new tab, for a crawler and without JavaScript. Pressed, it switches in
    place: a half-filled form, the rest of the query and the `#hash` stay.
    It also stores the choice in the cookie; nothing else does.
  - Links and navigations from an address with `?lang=` keep it
    (`keepAddressLocale`, the root route's search middleware), so English
    pages lead to English pages whatever the cookie says. Use `Link` for
    links between pages: a plain `<a href="/">` loses it.
  - A route whose loader makes text (`getLocale()`) has
    `searchLocale(opts.search)` in its `loaderDeps`, so a switch in place
    runs it again: the home and course pages' titles and share images.
  - The calendar links name the page's language, since `/calendar` and
    `/og` read their own `?lang=` and never a page's.
- **Dates, times, prices and counts stay on one line.** Do it in the markup,
  never with special characters in the messages: `whitespace-nowrap` on a
  short text, or [`OneLine`](src/components/one-line.tsx) for a date inside
  a sentence.
- **Formatting in the page's language:** a route reads the locale it formats
  dates, prices, weekdays and counts with (and sends with a booking) from
  `useLocale()` ([`src/lib/use-locale.ts`](src/lib/use-locale.ts)) and
  passes it down as a prop. It reads Paraglide's `getLocale()`, the source
  `m.*` copy reads, and `useFollowAddressLocale` re-renders it. Don't put the
  locale in route context: that is a snapshot, taken from the server render
  on hydration (a CDN-cached page may have been rendered in another
  language), so the copy switched while dates and prices stayed behind. Server HTML is cached on Vercel's CDN per locale
  ([Caching](#caching)).
- **Build env:** `vite build` calls `parseBuildEnv`
  ([`src/lib/build-env.ts`](src/lib/build-env.ts)) first and fails naming
  every missing variable. `vite dev` does not check.

## Caching

Vercel's CDN keeps what most visitors get, so most of them never reach the
server. Server responses are decided in one place,
[`src/lib/cdn-cache.ts`](src/lib/cdn-cache.ts) (`finishCaching`, the last
step in [`src/server.ts`](src/server.ts)); static files in
[`vercel.json`](vercel.json).

| What                                                                                                                        | Browser (`Cache-Control`)                              | CDN (`Vercel-CDN-Cache-Control`)                          | Shared by                                                                              | Dropped when                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`, `/book/<slug>`, `/calendar/<slug>.ics`, `/calendar/<slug>/google/<day>` (Google Calendar's `302`)                      | `public, max-age=0, must-revalidate`                   | `s-maxage=300, stale-while-revalidate=600`, tag `courses` | anonymous visitors with the same locale; a page with `?lang=` is the same for them all | a public course is written or a day of one fills up or gets a place back, or five minutes pass (then the next visitor within ten minutes gets the old copy while a new one renders): a quarter of an hour old at most |
| Their old-address redirects (`308`)                                                                                         | `no-store`                                             | as above                                                  | as above                                                                               | as above                                                                                                                                                                                                              |
| `/og/home/<version>`, `/og/course/<slug>/<version>` ([Share images](#share-images): the version is a checksum of the image) | `public, max-age=31536000, immutable`                  | `s-maxage=31536000`                                       | everyone                                                                               | never: a changed course or a new build is a new address                                                                                                                                                               |
| `/sitemap.xml`                                                                                                              | `public, max-age=0, must-revalidate`                   | `s-maxage=300, stale-while-revalidate=600`, tag `courses` | everyone                                                                               | as the course pages                                                                                                                                                                                                   |
| `/robots.txt`                                                                                                               | `public, max-age=0, must-revalidate`                   | `s-maxage=86400, stale-while-revalidate=31536000`         | everyone                                                                               | the next deploy                                                                                                                                                                                                       |
| `/assets/*` (hashed by the build)                                                                                           | `public, max-age=31536000, immutable` (Vercel's own)   | the deployment                                            | everyone                                                                               | never: a new build has new names                                                                                                                                                                                      |
| `/photos/*`, `/email/*`, `/favicon.svg`, `/apple-touch-icon.png`                                                            | `public, max-age=86400, stale-while-revalidate=604800` | `max-age=31536000`                                        | everyone                                                                               | the next deploy (CDN); a day, or a week in the background (browser)                                                                                                                                                   |
| `/calendar/admin/<token>.ics` ([The admins' calendar](#the-admins-calendar-of-every-class))                                 | `private, max-age=300` (the route's own)               | not kept                                                  | nobody                                                                                 | five minutes pass                                                                                                                                                                                                     |
| Everything else: `/admin`, `/auth`, `/booking/<token>`, `/api/*`, server functions, `404`s, errors, writes                  | `private, no-store`                                    | not kept                                                  | nobody                                                                                 |                                                                                                                                                                                                                       |

- **Per locale.** The course pages render in the visitor's language: the
  locale cookie, else `Accept-Language`. Vercel won't key its cache on
  `Cookie` (and caches nothing that varies on it). Paraglide puts
  `Vary: Cookie, Accept-Language` on every response, so `finishCaching`
  drops both from a shared one. The routes in
  [`src/lib/locale-cache-key.ts`](src/lib/locale-cache-key.ts) copy the
  cookie into a `?__locale=` key instead, which `server.ts` strips; without
  the cookie `finishCaching` makes the copy vary on `Accept-Language`. A render is only shared
  under the key of the locale it was rendered in.
- **A page's address with a language** (`/?lang=en`,
  `/book/<slug>?lang=en`) renders the same for every anonymous visitor, so
  it is shared whatever their cookie or `Accept-Language`, and only when it
  was rendered in that language. Vercel still keeps a copy per locale
  cookie, since the cookie's `?__locale=` key is part of the address too.
  The calendar's `?lang=` is not a page's: those answers are shared like
  the bare addresses.
- **Signed-in visitors** (a Better Auth cookie) get a key of their own,
  which is never shared, so they never get the anonymous copy and their
  render (which carries their Convex token) is never stored.
- **Courses change without a deploy.** Every course page is tagged
  `courses`, and a write to a course that is or was public (the admin form
  or the MCP server, not a draft's), or a booking or cancellation that
  fills a day or gives a full day a place back (`bookings.ts`), purges it: the backend's
  [`cdnPurge.ts`](../backend/convex/cdnPurge.ts) asks
  `POST /api/cache/purge` ([`src/routes/api/cache/purge.ts`](src/routes/api/cache/purge.ts),
  [`@workspace/cdn-purge`](../../../packages/cdn-purge/README.md)), which
  deletes the tag with Vercel's own purge API. No token to set up: the
  request is signed with a token both derive from `BETTER_AUTH_SECRET`.
- **No shared Sentry trace.** Sentry writes the request's trace into each
  page's `<head>`; `server.ts` takes it out of a page the CDN shares
  (`withoutSharedTraceMeta`, [`@workspace/cdn-purge/trace-meta`](../../../packages/cdn-purge/README.md#shared-pages-and-sentry-traces)),
  or every visitor who got the copy would join that one trace.
- **Places left change with every booking**, which purges nothing unless
  a day fills up or gets a place back: the cached HTML may show a count a
  quarter of an hour old at most (five minutes fresh, then ten served while
  it renders again). The home page and the booking page read
  the courses live (`usePublicCourses`, `usePublicCourse`), so the count,
  and whether a course is full, is Convex's right after the page loads
  (`src/routes/live-spots.test.tsx`). A booking is always checked against
  the live count in its own transaction.
- **A round ends at midnight**, which purges nothing either. The pages
  read the day in the loader and pass it down, so hydration matches the
  cached HTML, then `useStockholmToday` swaps in the browser's day: a
  cached copy that still offers a round that has just ended shows it over
  right after it loads, like the places left. Until then, and without
  JavaScript, the HTML (and the share image it names) may offer it for a
  quarter of an hour at most past midnight; `bookings.start`
  refuses it (`COURSE_ENDED`) whatever the page shows.
- **A photo replaced in place** (same name) reaches the CDN with the next
  deploy and a returning browser within a day (a week at most, in the
  background). Give it a new name for an immediate change.

To check a deployment: `curl -sI <url>/` twice and look for `x-vercel-cache:
HIT` on the second, then again with `-H 'Cookie: PARAGLIDE_LOCALE=en'`.

## Share images

What a shared link shows is drawn on the server, like Is Baby Out Yet?'s:
[`src/lib/og/og-image.tsx`](src/lib/og/og-image.tsx) lays out a React tree
with satori and renders it to a 1200 by 630 PNG with resvg, in the site's
look (the logo in bone on night, cream course cards with a blush edge, the
site's three fonts) with one of Sofie's photos pinned up like a print. The
fonts come from the `@fontsource` packages and the photo crops
(400 by 560 JPEG, from `public/photos/`) sit beside it, both bundled
(`?inline`), so drawing fetches nothing.

- `/og/home/<version>`, the home page's: the courses coming up (open or
  full and not over, earliest start first), three by name with kind, days,
  time, start and weeks, a "Fullbokad" stamp on a full one (marked `full`,
  or no place left on any day) and "+ 2 till" for the rest. With none, the
  brand card: the logo, the line and "Mammaträning & tjejträning i Malmö".
- `/og/course/<slug>/<version>`, a booking page's: the course's name, kind,
  days, start, its lowest price or the stamp ("Fullbokad", or "Avslutad"
  once over), and a photo of its kind. `<slug>` may be the id or an old
  slug, which redirect; a draft or unknown course is `404`.
- `/og` and `/og/course/<slug>` (each with `?lang=en`): fixed addresses
  that only redirect to the current image.
- `/og/preview` (`?courses=0`, `?course=tjejpasset-kvall-2027`,
  `?lang=en`): the same drawn from made-up courses
  ([`preview-courses.ts`](src/lib/og/preview-courses.ts)), where the demo
  login is (local and previews); `404` on production, never cached.

**Fresh when a course changes, without purging an image.** As Is Baby Out
Yet?'s `/og/baby/<id>` does, the version in an image's address is a
checksum: the language, exactly what the image shows, and the build that
draws it (its commit), so what is at an address never changes and is
cached for good, on the CDN and in browsers
([`share-courses.ts`](src/lib/og/share-courses.ts)). The pages' `og:image`
names the current checksum address directly: the page computes it in its
loader from the courses it loads anyway. A change to a public course (the
admin form or the MCP server: create, edit, status, delete), and a
booking or cancellation that fills a day or gives a full day a place back,
purge the pages (the `courses` tag, see [Caching](#caching)), so the next
page names the new image, at a new address that Facebook, Messenger, Slack
and the rest fetch afresh rather than showing the picture they kept. The
image routes compute the checksum again from Convex and answer anything
else (the fixed addresses, an old page's, a bare `/og/home/sv`) with a
`307` to the current address, which is never cached, so nothing about the
images needs purging. What nothing purges, a round that ended at midnight,
a cached page names for a quarter of an hour at most.

## Preview badge

A Vercel preview build shows a small blush "Förhandsversion" tab on the
left edge of every page, with the branch and short commit it was built from,
and its tab titles start with `[Förhandsversion]` (`[Preview]` in English)
([`preview-badge.tsx`](src/components/preview-badge.tsx)), and every page
says `noindex`, since the live preview's own domain doesn't get Vercel's
automatic one. The build
decides it: `vite.config.ts` defines `import.meta.env.VITE_PREVIEW_DEPLOYMENT`
from `VERCEL_ENV` and the git variables
([`preview-deployment.ts`](src/lib/preview-deployment.ts)), so it is off
in production and `vite dev` builds and no production page, cached or not,
can carry it.

## Convex, auth and admin

`src/router.tsx` builds
one raf-query client per server request (reads wait for the request's cookie
token, `src/lib/request-convex.ts`) and, in the browser, a live client over
the Convex websocket. Better Auth runs in Convex; `/api/auth/*`
([`src/routes/api/auth/$.ts`](src/routes/api/auth/$.ts)) proxies to its HTTP
actions, and `src/lib/auth-client.ts` owns sign-in, sign-up, sign-out and
password reset.

- `/auth/login`, `/auth/signup`, `/auth/forgot-password`,
  `/auth/reset-password`. Nothing public links to sign-up or login.
  Where `hasDemoLogin` ([`src/lib/has-demo-login.ts`](src/lib/has-demo-login.ts):
  `vite dev`, or `VITE_HAS_DEMO_LOGIN=true` on previews) is on, `/auth/login`
  starts filled in with the demo admin (see
  [the project README](../README.md#demo-login)).
- `/admin` ([`src/routes/admin/route.tsx`](src/routes/admin/route.tsx)) is
  guarded in its loader: signed out → `/auth/login?redirect=…`; signed in
  without `isAdmin` → a friendly "not an admin" page. See [Admin](#admin).
  How someone becomes an admin is in
  [the backend README](../backend/README.md#admins).
- Forms use `useStandardForm` / `Form` from
  [`@workspace/ui-patterns/form`](../../../packages/ui-patterns/src/form/README.md)
  (react-hook-form + zod schemas), under `AppFormProvider`
  ([`src/components/app-form-provider.tsx`](src/components/app-form-provider.tsx))
  in the root route. Each form's `unsaved` mode follows the rule of thumb in
  [the form README](../../../packages/ui-patterns/src/form/README.md#choosing-a-mode):
  - Draft (filled back in after a reload or a look at another page, for a
    day, with "Vi fyllde i det du skrev senast." and "Börja om" from
    [`draft-note.tsx`](src/components/draft-note.tsx)): the booking form
    (`booking:<courseId>`, without the two boxes to tick), a new course
    (`course:new`, `course:new:single`, or `course:copy:<id>` when copied:
    `newCourseDraftKey`) and sign-up (`signup`, never the password; a
    refusal sets a form error so the draft stays).
  - `"prompt"`: editing a saved course, the seller details and "Markera som
    betald" (all edit saved data).
  - `"lose"`: login, forgot and reset password, a new API key's name, the
    booking page's "Rätta e-postadressen", and the field-less or tick-only
    dialogs (publish one or several courses, "Avboka").

  Each submit handler shows the problems it expects itself (the auth forms
  toast an `AuthError`'s message, the admin forms set a field or form
  error); anything else gets a generic "Något gick fel" toast and goes to
  Sentry. Tests get the provider from `renderWithRouter`.

- **CDN cache:** never for a render made with a session cookie (its HTML
  carries the visitor's Convex token), `/admin`, `/auth` or a booking's
  page. See [Caching](#caching).

### Booking

`/book/$slug` reads `courses.getPublicByRef` (`src/lib/bookings.ts`), live
in the browser, so the places left count down while the form is open.
`$slug` may be the course's slug, its id or a slug it had before
([the backend's slug rules](../backend/README.md#the-slug)): the loader
answers anything but the current slug with a permanent redirect (`308`,
kept by the CDN until the course changes but never by a browser, so a slug
renamed back can't loop) to `/book/<current slug>` with the query kept, so the address bar
always shows the readable slug. A draft, deleted or unknown course is not
found by any of them; a course that is full (or whose every day is) or
over (closed, or its last class before today in Stockholm, whatever its
status says) says so, with how to reach Sofie, instead of the form.

- **Three steps, days first.** Labels and help texts are in Sofie's words
  (English translated), from her own Google Form.
  1. "Vilken eller vilka dagar vill du träna?": the days, with the places
     left on each and the price for the days picked.
  2. "Om dig 💕": "Förnamn" and "Efternamn" (side by side, also on a
     phone), "E-post (för bokningsbekräftelse och kvitto)"; then, all
     optional, a phone number, Instagram username (with her text about the
     round's group chat: a username given means she adds them), health and
     injuries (a help text per course kind), and for mammaträning the
     baby's age at the start.
  3. "Redo att köra? 🥊": "Jag är redo ✨" under her statement about
     listening to your body, and "Jag godkänner" under the course kind's
     terms. Both boxes must be ticked.

  Under the button: "Du betalar ingenting nu. Hur du betalar får du på
  mejl från mig. 💌" No address or personnummer: a receipt
  needs only the name. No experience question, no separate group chat box.

- **Made for a phone.** The days are big cards that ink in with the
  site's offset ink edge when ticked and sink when pressed. The three
  steps have numbered badges that turn into ticks from the top as each is
  filled in (the optional questions only hold "Om dig" back when one is
  too long, not a phone number or not a handle); nothing is marked
  wrong until the button is pressed. The button sits on a bar with the days picked and their price,
  sticky along the bottom from the moment the form comes into view and
  settling at its end (`BookingBar` in
  [`booking-form.tsx`](src/components/booking/booking-form.tsx)); it
  leaves room for the home indicator (`env(safe-area-inset-bottom)`), and
  on a touch screen it steps aside while a field is typed in, so it never
  rides on the keyboard. A focused field, also the first problem after a
  press, stops under its label and clear of the bar (`scroll-margin`, in
  `styles/app.css`). While sending, the button says so and can't be
  pressed again: `book` ([`lib/bookings.ts`](src/lib/bookings.ts)) calls
  the `bookings.start` mutation and goes straight to the booking's page,
  where the email's row in the facts says how the confirmation is going.
- **Whole-card choices.** The day cards and the two consent boxes are
  whole `<label>`s: every part of the card ticks the box, and on a pointer
  device a hovered card gets a small ink edge (`[data-choice]` in
  `styles/app.css`). `/book/<slug>` opens at the top like any page; a day
  not picked is a problem like any other, shown on the days when the
  button is pressed (the first problem gets the focus).
- **Good to know.** Above a mammaträning form, a short list from her form's
  description: be there at 9.45 for a round's first session, prams fit in
  the venue, the babies' age, and when to start after giving birth
  (`MammaInfo` in
  [`booking-page-view.tsx`](src/components/booking/booking-page-view.tsx)).
- **One set of rules.** The form checks itself with the backend's own
  `checkBooking`, then calls `bookings.start`. Every `BookingProblem`,
  whoever found it, is placed by
  [`src/lib/booking-errors.ts`](src/lib/booking-errors.ts): on its field,
  or above the button for the booking as a whole (`TOO_MANY_ATTEMPTS`,
  `BUSY`). Trouble with the confirmation never stops the booking: the
  backend retries it in the background, and the booking's page shows it
  ([backend Emails](../backend/README.md#emails)). `SESSION_FULL` unticks the day and names it; the live course
  then shows it as full. `bookings.start` answers a rejection rather than
  throwing it, so the route's `onBook` hands it back to the form
  (`OnBook` in [`src/lib/bookings.ts`](src/lib/bookings.ts)); only a call
  that failed shows "Bokningen gick inte att skicka".
- **After booking** the form moves on (replacing itself in the history) to
  the booking's own page, `/booking/$token`
  ([`src/routes/booking/$token.tsx`](src/routes/booking/$token.tsx),
  [`BookingStatusView`](src/components/booking/booking-status-view.tsx)):
  what was booked and where it stands, live from `bookings.byToken`:
  booked (with how to pay, by when, when Sofie has a bankgiro or Swish
  number saved; otherwise that Sofie emails how to pay), paid (receipt
  number and day), let in for free ("Du är med, jag bjuder! 💛": nothing to
  pay, no amount or receipt shown) or cancelled. A booked one
  is "YES! Din plats är bokad!" from the first paint, whatever its
  confirmation is doing; only the email's row in the facts (`EmailFact` in
  [`booking-confirmation.tsx`](src/components/booking/booking-confirmation.tsx))
  follows it: the address with a spinner, then a green tick, and a few
  words under it (a polite live region). **No phase moves the page:** every
  phase's words are always laid out, unseen, in the one grid cell the
  current ones show in, and the icon's box is always there, so the row is as
  tall whatever it says. Keep the words short (one line at 320 px), and let
  nothing else on the page depend on the phase. Being retried, sent with
  no webhook since (2 minutes: check the spam folder) or held (our or
  Resend's trouble), the row says so. Didn't arrive: "Kom inte fram ·
  Rätta adressen" in red, and an error toast
  ([`use-undelivered-toast.ts`](src/lib/use-undelivered-toast.ts)), on load
  too, which is what a screen reader hears. Both open a small dialog
  (`FixEmailDialog`) with the failed address filled in to correct
  (`bookings.changeConfirmationEmail`; unchanged it is refused on the
  field) and Sofie's email.
  - The toast can't be closed (it can when no other address may be given).
    It goes while the dialog is up, when solved and when the page is left,
    and is back when the dialog closed with nothing fixed. The page keeps
    room for it under the footer (`BookingShell`'s `toastRoom`) in every
    phase, so its end can be scrolled clear.
  - The dialog ([`use-fix-email-dialog.ts`](src/lib/use-fix-email-dialog.ts))
    opens with a pushed history entry, so "back" closes it. It shows what it
    was opened with until its exit has ended, whatever the live booking does
    under it, and the button stays pending until then. An address typed in
    asks before it is lost (`unsaved: "prompt"`).
    With a Swish number, how to pay also has a "Betala med Swish" button (a
    touch screen) and a QR code (a mouse, or `md` and up; a tablet gets
    both), chosen by CSS alone
    ([`swish-pay.tsx`](src/components/booking/swish-pay.tsx)). Both are the
    same link, `swishLink` in the backend's
    [`payment.ts`](../backend/src/payment.ts), which opens Swish with the
    number, amount and reference filled in and locked. We draw the code
    ourselves (`uqr`), so no other service sees the payment. The logos in
    [`src/assets/`](src/assets/) are
    [Swish's own files](https://www.swish.nu/marketing-toolbox/logotype):
    never edit them, and keep them on white.
    The emails link to it. The address is the key to the booking, so the page is `noindex`,
    `Cache-Control: private, no-store`, sends no referrer, and its token is
    cut out of everything sent to Sentry
    ([`redact-booking-token.ts`](src/lib/redact-booking-token.ts), wired in
    `instrument.*.ts`). A token that is nobody's says so plainly. Nothing
    typed in the form is logged, and error messages never repeat it.
- **One submit at a time:** [`Form`](../../../packages/ui-patterns/src/form/README.md) ignores a
  second submit while one is being sent.
- **A single class** (a course of one week) is named by its date and priced
  without "a week" everywhere (`isSingleClass`, `sessionDayLabel` in
  [`course-format.ts`](src/lib/course-format.ts)); a course with one day
  shows that day as fixed instead of a tick box.
- **Test data:** where `hasDemoLogin` is on, a "🧪 Fyll i testdata" button
  fills the form (and the admin's new-course and seller forms) without
  sending it. Its values live in [`test-data.ts`](src/lib/test-data.ts),
  which is only fetched when the button is pressed
  ([`load-test-data.ts`](src/lib/load-test-data.ts)), so never on
  production.
- **Test addresses:** on `vite dev` and previews (`showTestAddresses` in
  [`test-addresses.ts`](src/lib/test-addresses.ts), the preview badge's
  gate), a dashed row of chips under the email field (and the booking
  page's "fix the address" field):
  [`TestAddressPicker`](src/components/test-address-picker.tsx). ✅
  Levereras · ⏳ Försenad · ↩️ Studsar · ⚠️ Spam · 🚫 Spärrad · 🔁 Lyckas andra gången
  · ⛔ Avvisas · 🤐 Tyst: each fills in that case's test address with a
  unique label (`bounced+k3f9@resend.dev`), which the backend's
  [fake sender](../backend/README.md#the-fake-sender) plays out, so a
  bounce, a delay or a refused address can be tried. The cases are the
  backend's one list, `src/testAddresses.ts`.

### Admin

Seven sections, in the header of every admin page:

| Route                                                                                                         | What                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin`                                                                                                      | Overview: what needs Sofie (emails that didn't arrive, drafts to publish, bookings to mark paid, seller details missing, the admin's own calendar address not yet in any calendar), what is open with the places left, the latest bookings                                                                                                                                                         |
| `/admin/courses`, `/admin/courses/new` (`?copy=<id>`, `?single=true`), `/admin/courses/$courseId`             | The course list with bookings per course; one course: its bookings in short (below), then its form                                                                                                                                                                                                                                                                                                 |
| `/admin/bookings` (`?course=`, `?status=`)                                                                    | The one list of bookings, filtered in the address, so every count and link elsewhere leads to it filtered. CSV and receipts (a zip of PDFs) of what the filter shows, named after the filters and the content. `/admin/courses/$courseId/bookings` redirects (301) here                                                                                                                            |
| `/admin/bookings/$reference` (`?course=`, `?status=`: the list to go back to)                                 | One booking in full: payment, "mark as paid", "cancel", its receipt as PDF, health and injuries, emails, history. A deleted course's booking works the same                                                                                                                                                                                                                                        |
| `/admin/customers`                                                                                            | One row per email address, read off the bookings ([`customers.ts`](src/lib/customers.ts)); opening one shows their bookings                                                                                                                                                                                                                                                                        |
| `/admin/emails`, `/admin/emails/$email` (`?variant=`, `?vat=`, `?emailLang=`, `?width=`, `?view=`)            | Every email the site sends, previewed with made-up data, and a test to yourself (below)                                                                                                                                                                                                                                                                                                            |
| `/admin/settings`                                                                                             | The seller details receipts print, and the payment details (bankgiro, Swish, days to pay) the confirmation and booking page give; the "Kalender" card ([The admins' calendar](#the-admins-calendar-of-every-class)); "Mejl om bokningar" (`#notifications`), where each admin turns the new-booking email off for themselves (turning it off asks first, with `Ask` from `@workspace/ui-patterns`) |
| `/admin/advanced/activity` (`?reference=`, `?machine=`, `?problems=`, `?before=`), `/admin/advanced/api-keys` | Avancerat, a tab each: the log of the bookings' machines (the booking, its admin notice) and their emails', and for one booking their diagrams with the path taken ([backend: Activity](../backend/README.md#activity)); the MCP API keys and their latest calls. `/admin/api-keys` redirects (301) to the second                                                                                  |

- **Machine diagrams** ([`machine-diagram.ts`](src/lib/machine-diagram.ts)):
  the backend's Mermaid source, made compact (states and events, and only
  the part the row has been in: the ways out of the states it went through
  and where it is, and where they lead; the README has the whole), drawn by
  [Pele](https://pele.run) in the admin's colours (its CSS variables, set
  in `styles/app.css`): the current state filled, the states visited and
  the transitions taken drawn in the accent; a state the diagram doesn't
  have (history from before a rename) is left unmarked. At its own size,
  scrolled sideways on a phone, where shrunk to fit it can't be read. Pele's
  core and its state diagram only (`pele/core`, `pele/diagrams/state`) are
  imported the first time a diagram renders (`loadPele`), so no public
  page ships it. The
  drawing is hidden from screen readers; the steps are listed in words
  beside it.
- **A course's bookings in short**
  ([`course-summary.tsx`](src/components/admin/course-summary.tsx)), above
  the course form: booked and places left per day; all, unpaid, paid and
  cancelled as links to `/admin/bookings`; and who is coming (not the
  cancelled) with days, the baby's age and what they wrote about health and
  injuries, to read in one place before a class. More than six start folded.
  That text is only here and on the booking's own page, never in the lists
  or the CSV. Both pages say `preload: false`, so a link to them in view
  fetches none of it (`admin-preload.test.ts` checks every admin page).
- **Course order** ([`admin-courses.ts`](src/lib/admin-courses.ts)): every
  admin list of courses (the course list, the bookings page's course filter)
  goes drafts first (soonest start first), then open courses by start date,
  then full ones (marked `full`, or no place left on any day, counted by
  `bookings.counts`), then past ones (`closed`, or the last class before
  today in Stockholm), most recently ended first. A draft stays a draft
  even once its date has passed. `/admin/courses` lists them under those
  headings, with `?show=upcoming|draft|past` to narrow it; full and past
  rows are greyed out with the reason as their badge, drafts are
  highlighted. Each row shows when (a single class by its date, a round by
  its start and weeks), each day's time and places left, and booked/paid.
- **Publishing** ([`publish-course.tsx`](src/components/admin/publish-course.tsx)):
  every draft is in one to-do on `/admin` (folded when there are more than
  three) and highlighted in the course list, each with "Publicera", which
  asks first and says what publishing does (shown on the site, bookable).
  "Publicera flera" ticks several drafts (none ticked to begin with) and
  publishes them together. Both call `courses.update` with `status: "open"`
  per course (`publishCourses`); a refusal, such as a draft whose date has
  passed, is said in the dialog.
- **Empty states** say what a section is for and what to do next
  (`EmptyState` in [`admin-ui.tsx`](src/components/admin/admin-ui.tsx)): a
  new site starts with every section empty.
- **The course form** ([`course-form.tsx`](src/components/admin/course-form.tsx),
  rules in [`src/lib/course-form.ts`](src/lib/course-form.ts)) is written
  for someone who isn't technical: a round or a single class; Swedish
  only if she likes (English left empty repeats the Swedish); picking a
  start date sets the weekday of a course with one class day, and a start
  that isn't a class day is said plainly with the fix one press away; the
  end time follows the start time; one price per number of days a week the
  class days allow; each status says what it does; a warning once the
  course has bookings; and the course's card as visitors will see it,
  beside the form. Saving a course that is live as saved (`open` or
  `full`) asks first ("Kursen är publicerad"), since the changes show on
  the site at once; drafts, closed courses and new ones save straight away.
  The question comes once the form checks out and before it submits:
  `Form`'s `confirm` prop `await`s it through
  [`Ask`](../../../packages/ui-patterns/src/ask/README.md)
  (`@workspace/ui-patterns/ask`), as `<Form confirm={live ? () => ask() :
  null} …>`; other forms pass `null`.
  "Avbryt" or Esc submits nothing, so every edit (and a failed save's
  error) stays in the form and leaving still asks first. The slug is never
  typed: `courses.create` gets `slug: null` and an edit never sends one.
  The backend makes it from the title and start year, holds it once the
  course is published, and redirects the old one when a published course
  is renamed.
- **Emails** ([backend: Delivery status](../backend/README.md#delivery-status)):
  each booking's page lists the emails it sent (confirmation, the admins'
  notifications, receipt or "Besked om gratisplats") and where each stands ("Bekräftelse:
  levererad"); one that bounced, was marked as spam or couldn't be sent is
  red with Resend's reason. Every such problem is also the first to-do on
  `/admin` ("Mejl som inte kom fram"), with a link to the booking's page
  and "Markera som klart" once Sofie has reached the person another way.
- **No address or personnummer** is asked for or shown: a receipt needs
  only the name.
- **Email preview** ([`emails-view.tsx`](src/components/admin/emails-view.tsx),
  [`email-previews.ts`](src/lib/email-previews.ts)): a list of every email;
  opening one renders it in its loader with the backend's own made-up cases
  ([`emailPreviews.ts`](../backend/src/emailPreviews.ts): a course and a
  single class, with and without payment details) through the very
  `render*` functions the backend sends with, loaded on demand so React
  Email stays out of other pages. Every email with a price can be seen
  from a seller who is VAT-registered at 6% (the default) or who isn't
  ("Moms": `?vat=registered|unregistered`), whatever the saved seller
  details say. Case, VAT, language, width (600 / 375 px) and "as email" /
  "as text" are links in the address. The
  message is shown in an `<iframe sandbox="" srcdoc>`, so nothing in it runs
  or reaches the page. "Skicka test till mig" calls `emailPreview.sendTest`,
  which sends that email to the signed-in admin's own address only, through
  the usual delivery: Resend on production; on previews and locally the
  backend's fake sender only logs it.
- **CSV** ([`bookings-csv.ts`](src/lib/bookings-csv.ts)): name, first
  name, last name (empty for a booking made before the form asked for
  them apart), email and phone (empty when not given) first, then days,
  amount, reference, status, dates, receipt number and course. Health and injuries stay out of it. Semicolons, a
  byte order mark and CRLF for Excel in Swedish; cells with `;`, `"` or a
  line break are quoted; a cell that would be read as a formula (starting
  with `=`, `+`, `-`, `@`, tab or return) gets a leading apostrophe.
  Excel shows that apostrophe, so a Swedish mobile is written
  `070-123 45 67` (`formatPhone`), which stays text with its zero; only
  other numbers keep their `+`, and get the apostrophe.
- **Names of the CSV and the zip**
  ([`export-filename.ts`](src/lib/export-filename.ts)): the filters that
  were on, then six characters of the content's SHA-256, as
  `bokningar-mammatraning-var-2027-betalda-3f9a1c.csv` or
  `kvitton-3f9a1c.zip`, so the same content always gets the same name. The
  zip's is of what its receipts say, as its bytes hold the time it was
  made. The statuses are `obetalda`, `betalda` and `avbokade`; a deleted
  course goes by its title.
- **Receipts as PDF** ([`receipt-pdf.tsx`](src/lib/receipt-pdf.tsx),
  [`download-receipts.ts`](src/lib/download-receipts.ts)), for the
  bookkeeping: "Ladda ner kvitto (PDF)" on a paid booking's page saves
  `2027-01-14-kvitto-2027-001.pdf`, the day it was paid first. "Ladda ner 12 kvitton (PDF)", at
  `/admin/bookings` under the filters, whose picks it follows, saves the receipts of the paid bookings shown as a zip: one PDF per
  receipt, so each can be attached to its own entry in the books, in a
  folder per month paid (`2027-01/2027-01-14-kvitto-2027-001.pdf`). No file name says
  who bought. The list holds the newest 1000 bookings, so the zip covers no older ones. The rows are the emailed receipt's, in its language, from
  `receipts.printable` ([backend](../backend/README.md#admin-api)). The
  browser makes the files with react-pdf and fflate, loaded with the fonts
  (about 520 kB gzipped) in the background once the list or a booking's page is up and
  the browser idle ([`use-idle-preload.ts`](src/lib/use-idle-preload.ts)), in
  no other page and not on the server. The fonts cover Latin (Vietnamese too) and Cyrillic: emoji are left
  out, and any other letter (Greek, Arabic, …) prints as "?", unlike in the email. If anything fails, nothing is
  saved and a toast says so.
- **Payment date and method:** "Markera som betald" starts without either
  ("Välj betalsätt" is a placeholder that can't be saved), and says which is
  missing if it is saved without: the receipt can't be undone, so both are
  always what Sofie picked. The date is today at the latest, by the
  clock when it is picked and saved, not when the page was opened.
- **Let in for free:** in the same panel, under a line with "eller", "Ska
  hon inte betala? Släpp in henne gratis – …" and an outlined "Släpp in
  gratis". It asks first, built like "Avboka": "Släppa in Anna Andersson
  gratis?" and what happens (she keeps her place, gets an email that it's
  free, no receipt or receipt number, can't be undone), "Ja, släpp in gratis"
  or "Tillbaka". It calls `bookings.letInFree`; the dialog sits outside the
  payment form, whose submit its own would otherwise trigger through the
  portal. Such a booking has its own status, **Gratis**, with an outlined
  brand-colour badge, next to Obetald/Betald/Avbokad: in the lists, the
  booking's page, the course summaries' counts and the status filter (its
  own choice, as it is neither paid nor unpaid). Its page says when and by
  whom ("Insläppt gratis 14 jan. 2027 10:15 · av Sofie"), shows the price as
  "Gratis · ordinarie 1 650 kr", and has no receipt to download; the receipt
  zip leaves it out, as it has none. The activity log puts the admins' steps
  in words over the event's name ("Släppte in gratis", "Markerade som
  betald", "Avbokade").
- **Receipt number:** "Kvittonummer" waits for the payment date, whose year
  decides the series, then shows the year of
  the payment date, fixed (`2026-`) and flush with the number, then the
  series' next number padded as issued (`074`), live from
  `bookings.receiptCounters`, and sent as `null` so the backend takes the
  next. Only a number Sofie typed is sent, padded once she leaves the field, and dropped if a day in another year is picked;
  under it, "Kvittot får nummer 2026-074 ✨" follows what she types. A number a receipt already
  has is refused ("Kvitto 2026-074 finns redan…").

### MCP server

`/api/mcp` ([`src/routes/api/mcp.ts`](src/routes/api/mcp.ts)) is the admin
MCP server for AI agents: [`src/lib/mcp/server.ts`](src/lib/mcp/server.ts)
(transport, `401`/`403`/`405`/`413`/`429`, headers),
[`tools.ts`](src/lib/mcp/tools.ts) (the tools, their zod schemas and the
JSON Schemas `tools/list` gives) and [`results.ts`](src/lib/mcp/results.ts)
(what a call answers, with each problem code explained). Its tests inject
a fake backend. How it works, its security and how to connect are in
[the backend README](../backend/README.md#mcp-server-for-ai-agents).

### Convex logs

`/api/logs/convex` ([`src/routes/api/logs/convex.ts`](src/routes/api/logs/convex.ts))
is where production Convex's webhook log stream posts the backend's
`console` lines. `handleConvexLogStream` from
[`@workspace/sentry`](../../../packages/sentry/README.md#convex-logs) checks
the stream's signature against `CONVEX_LOG_STREAM_SECRET` (`401` unsigned or
wrongly signed, `503` without the variable, `405` for anything but `POST`),
runs each line through `redactSecrets` and sends it to Sentry Logs. Which
log and error goes where: [the project README](../README.md#deploy).

### Public courses

Public pages read courses through one seam,
[`src/lib/public-courses.ts`](src/lib/public-courses.ts): prefetch
`publicCoursesQuery` (`courses.listPublic`) in the loader and read it with
`usePublicCourses` in the component. The entry is live in the browser, so an
admin's edit shows without a reload.

```tsx
import { load, swr } from "@raf-query/react";
import { publicCoursesQuery, usePublicCourses } from "@/lib/public-courses";
import { useLocale } from "@/lib/use-locale";

export const Route = createFileRoute("/")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      courses: swr(publicCoursesQuery, {}),
    });
    return handles;
  },
  component: Page,
});

function Page() {
  const locale = useLocale();
  const courses = usePublicCourses(Route.useLoaderData().courses);
  return <HomeView courses={courses} locale={locale} />;
}
```

### Maps and calendar links

- **Addresses** link to Google Maps through `googleMapsUrl(venue)`
  ([`src/lib/maps.ts`](src/lib/maps.ts)), in a new tab. Venue blurbs that
  only name the gym in prose add a "Hitta hit på Google Maps" link instead.
- **Calendar links** all go through the site's own routes, whose
  addresses [`backend/src/calendarLinks.ts`](../backend/src/calendarLinks.ts)
  builds (the emails use the same, as whole URLs, naming the course by id
  so they outlive a rename; the site's own pages name the slug). Both read
  `courses.getPublicByRef` on every request
  ([`src/lib/calendar-routes.ts`](src/lib/calendar-routes.ts), the read
  injected so its tests stub it), so a link in an old email follows an
  edited time or venue (the CDN keeps them until the course changes, see
  [Caching](#caching)); an old slug (and, for the Google link, the id)
  answers `308` to the same address with the current slug and the query
  kept. Both work for open, full and closed courses, answer `404` for a
  draft or an unknown course, and say `X-Robots-Tag: noindex`. Each event's `URL:` and description link `/book/<course id>`,
  and its `UID` is the course id and the day, so the same event survives
  a rename. `?lang=sv|en` sets the
  events' language (the emails pass the participant's); without it, the
  visitor's.
  - `/calendar/<slug>.ics`
    ([`src/routes/calendar/{$slug}[.]ics.ts`](src/routes/calendar/{$slug}[.]ics.ts))
    answers an RFC 5545 file, served `inline` so a calendar app or browser
    opens it: one weekly event per session day
    (`RRULE:FREQ=WEEKLY;COUNT=<weeks>`) from the first matching weekday on
    or after `startDate`, in `Europe/Stockholm` local time with its own
    `VTIMEZONE`. By the course's id (the emails' link) it is served as it
    is, not redirected, so a calendar that subscribes to that address
    isn't redirected on every refresh. `?sessions=tue,thu` keeps only those
    days, in that order (a booking's). A day the course no longer has is
    left out, so an old link keeps working for the booking's other days;
    only none left is `404`. It asks a calendar that subscribes to it to
    fetch it hourly (`REFRESH-INTERVAL`, `X-PUBLISHED-TTL`). The pure
    builder, with escaping, 75-octet folding and CRLFs, is
    [`src/lib/ics.ts`](src/lib/ics.ts).
  - `/calendar/<slug>/google/<sessionId>`
    ([`src/routes/calendar/$slug.google.$sessionId.ts`](src/routes/calendar/$slug.google.$sessionId.ts),
    `googleCalendarResponse` in [`src/lib/calendar.ts`](src/lib/calendar.ts))
    answers `302` to Google Calendar's "add event" page for that day,
    repeating weekly for the whole course, or `404` for a day the course
    doesn't have.
- [`add-to-calendar.tsx`](src/components/add-to-calendar.tsx) puts
  classes in a calendar the same way on every device (in-app browsers
  aside, below):
  - `<SessionCalendarButton>`: a calendar icon beside each session day's
    line ("Tisdagar 18:00") on the home page's course cards and
    `/book/<slug>`'s brief, named "Lägg till tisdagar i kalendern" (its
    `aria-label` and `title`; a single class names its date). It is a
    `<button popovertarget>` that opens a native `popover="auto"` for that
    day only: "Google Kalender" (`/calendar/<slug>/google/<sessionId>`) and
    "Apple, Outlook eller annan kalender" (the `.ics` with
    `?sessions=<that day>`).
  - `<BookingCalendarLink>`: on `/booking/<token>`, one link, "Lägg in dina
    pass i kalendern 📅", to the `.ics` with every day booked
    (`?sessions=`), so two days go in at once (a Google "add event" link
    holds only one weekly event, and Android's Google Kalender opens the
    file too); nothing once the booking is cancelled.

  The browser opens and closes a day's popover (outside click,
  Escape, focus moves into it with Tab) with no state of ours, and draws it
  in the top layer, so opening it moves nothing and no `overflow` clips it.
  It is placed with CSS anchor positioning (each button is its own
  popover's `anchor-name`): under the button, centred on it but kept on
  screen, flipped above when there is no room below. Browsers without
  anchor positioning show it at the bottom of the screen, centred.
  In an app's in-app browser (Instagram, Facebook, TikTok, …) the links
  open in the system browser instead: on iOS an `.ics` tap does nothing
  there, and Google Kalender isn't signed in. See
  [`@workspace/ui-patterns/system-browser`](../../../packages/ui-patterns/src/system-browser/README.md).
  [`add-to-calendar.test.tsx`](src/components/add-to-calendar.test.tsx)
  and the pages' tests check the markup and the links through
  [`src/test/calendarPopover.ts`](src/test/calendarPopover.ts).

### The admins' calendar of every class

`/calendar/admin/<token>.ics`
([`src/routes/calendar/admin/{$token}[.]ics.ts`](src/routes/calendar/admin/{$token}[.]ics.ts),
[`src/lib/admin-calendar.ts`](src/lib/admin-calendar.ts)) is a calendar
for an admin's own calendar app to subscribe to (Google Calendar "From
URL", iPhone and Mac "subscribed calendar", Outlook "Subscribe from
web"). Each admin has their own address; the calendar is the same for
all of them:

- **What:** one event per class (each session day of each week) of every
  course that isn't deleted (drafts too, titled `📝 Utkast: …`; published,
  the same events lose the mark, as their UIDs don't depend on the
  status; and open, full and closed), from six months back on, in `Europe/Stockholm` with its `VTIMEZONE` (the same
  `ics.ts` as the course files). Titled `Mammaträning vår · 4/8 bokade`
  (`· 4 bokade` without a limit); the description has the places booked
  and free, the course's status, the day's note and a link to
  `/admin/courses/<id>`; `LOCATION` is the venue. UIDs are
  `<course id>-<session id>-<YYYYMMDD>@strongbysofie-admin`, so an edited
  count or time updates the same event. It asks for a refresh every 15
  minutes (`REFRESH-INTERVAL`, `X-PUBLISHED-TTL`), which Apple and
  Outlook may honour and Google ignores. Swedish; `?lang=en` for English.
- **No personal data:** it reads `calendarFeed.courses`, which answers
  counts only (no names or emails).
- **The token is the key:** no sign-in (calendar apps can't), but the
  address has 256 random bits, one per admin, kept in the backend's
  `calendarFeeds` table ([backend](../backend/README.md#admin-calendar)).
  A wrong or replaced token, or one whose admin is an admin no longer,
  answers `404`. It is cut out of what Sentry gets, like a
  booking's token, and the answers say `noindex`.
- **Cache:** `Cache-Control: private, max-age=300` (the calendar app may
  keep it five minutes), never on the CDN (`finishCaching` keeps this
  route's own `private, max-age`, see [Caching](#caching)). A CDN copy
  keyed by the secret would keep the old address working after "Byt
  länk", and a tag purge for it would be machinery for a feed fetched a
  few times an hour at most; each fetch is one Convex query.
- **Admin:** the "Kalender" card at `/admin/settings`
  ([`calendar-feed-card.tsx`](src/components/admin/calendar-feed-card.tsx))
  makes the signed-in admin's own address on first use ("Skapa
  kalenderlänk"), then offers it
  only to subscribe to, the same on every device. "Google Kalender" opens
  Google's "add by URL" page in a new tab with the feed filled in
  (`settings/addbyurl?cid=<the webcal:// address, URL-encoded>`), and
  copies the address too in case the field comes up empty; the line under
  it says to tap "Lägg till kalender". That is the route that works from
  Google's Android app too (its subscribe link, `calendar/r?cid=`, adds a
  calendar that never syncs there). "Apple, Outlook eller annan kalender"
  is `webcal://`. Then the address with "Kopiera länk", for anywhere else.
  Nothing to download: a copy never updates. Until a calendar app has
  fetched the admin's current address (`calendarFeed.getToken`'s `visitedAt`; the
  route notes the first fetch with `calendarFeed.markVisited`), `/admin`
  lists that admin the to-do "Lägg in kalendern i din telefon 📅", linking
  to `/admin/settings#calendar`; it goes by itself once their feed is
  fetched (another admin's fetch doesn't count).
  A new link ("Byt länk") starts unfetched again.
  Any fetch counts, a browser or a chat app's link preview too, and
  re-adding an address Google already has doesn't fetch it again.
  "Byt länk" (asked first) makes the admin a new address; their old one
  stops working at once, and other admins' keep working. Previews have
  one for the demo admin from the seed.
