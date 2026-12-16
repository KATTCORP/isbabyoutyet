# `@marvetta/backend`

Convex schema and functions for [Marvetta](../README.md): Better Auth
(email + password, invite-only coach sign-up, password reset by email), the
coach's profile, and the booking domain: studios, offerings, dated sessions,
customers, orders, bookings and waiting lists, with public reads for the
studio site and owner-only functions for the coach. `AGENTS.md` and
`CLAUDE.md` are symlinks to this file. Payments (Stripe) are a later
milestone: until then a booking is an `on_site` order (pay at the studio) and
refunds are only recorded. It also holds the coming-soon page's waitlist.

The layout copies [Is Baby Out Yet?'s backend](../../isbabyoutyet/backend/README.md)
on purpose, slimmed to what sign-up and sign-in need. A shared `packages/auth`
can come later, once both apps have settled what they share. For Convex APIs,
read `../../isbabyoutyet/backend/convex/_generated/ai/guidelines.md` and the
Convex skills in [`../../isbabyoutyet/backend/.agents/skills/`](../../isbabyoutyet/backend/.agents/skills/);
this backend doesn't install its own copy (`aiFiles` is off in `convex.json`).

| Path                                                                                                                                             | What                                                                                                                                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`convex/auth.ts`](convex/auth.ts)                                                                                                               | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in                                                                                                                                                                                                                            |
| [`convex/coachInvite.ts`](convex/coachInvite.ts)                                                                                                 | The invite-code check on `/sign-up/email`                                                                                                                                                                                                                                                                                     |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)                                                   | Email port (log locally, Resend on Vercel) and the plain password-reset email                                                                                                                                                                                                                                                 |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts)                                             | `profile.get`, and the `userProfiles` row (locale `en-GB` / `sv`, time zone) made on first auth                                                                                                                                                                                                                               |
| [`convex/schema.ts`](convex/schema.ts), [`convex/validators.ts`](convex/validators.ts)                                                           | Tables (below) and the validators they share with function args and returns                                                                                                                                                                                                                                                   |
| [`convex/studioAccess.ts`](convex/studioAccess.ts)                                                                                               | `studioQuery` / `studioMutation` (owner only, tenant row rules), `coachQuery` / `coachMutation`                                                                                                                                                                                                                               |
| [`convex/publicStudio.ts`](convex/publicStudio.ts), [`convex/publicDto.ts`](convex/publicDto.ts)                                                 | Public reads for `marvetta.com/{slug}` and what they may return                                                                                                                                                                                                                                                               |
| [`convex/booking.ts`](convex/booking.ts)                                                                                                         | Public booking, waiting lists, the booking link (view, cancel)                                                                                                                                                                                                                                                                |
| [`convex/studios.ts`](convex/studios.ts), [`convex/studioHandles.ts`](convex/studioHandles.ts)                                                   | Create a studio, settings, page content, handles and their redirects                                                                                                                                                                                                                                                          |
| [`convex/offerings.ts`](convex/offerings.ts), [`convex/sessionGeneration.ts`](convex/sessionGeneration.ts), [`convex/crons.ts`](convex/crons.ts) | The catalogue, dated sessions, and the cron that expands weekly classes                                                                                                                                                                                                                                                       |
| [`convex/schedule.ts`](convex/schedule.ts), [`convex/roster.ts`](convex/roster.ts)                                                               | The coach's schedule and session screen: attendance, cancellations, refunds, promotions                                                                                                                                                                                                                                       |
| [`convex/clients.ts`](convex/clients.ts), [`convex/dashboard.ts`](convex/dashboard.ts)                                                           | Clients with lifetime value and history; dashboard numbers                                                                                                                                                                                                                                                                    |
| [`convex/bookingCore.ts`](convex/bookingCore.ts), [`convex/bookingFlows.ts`](convex/bookingFlows.ts)                                             | Shared writes (seats, orders, refunds, queues) behind the public, coach and seed paths                                                                                                                                                                                                                                        |
| [`src/`](src/)                                                                                                                                   | Pure rules: [`handles.ts`](src/handles.ts) (incl. `RESERVED_HANDLES`, which also lists the web's marketing pages and files like `robots.txt`), [`zonedTime.ts`](src/zonedTime.ts), [`ics.ts`](src/ics.ts), [`bookingRules.ts`](src/bookingRules.ts), [`errors.ts`](src/errors.ts), [`studioOptions.ts`](src/studioOptions.ts) |
| [`convex/waitlist.ts`](convex/waitlist.ts), [`src/waitlist.ts`](src/waitlist.ts)                                                                 | `waitlist.join` and its rules                                                                                                                                                                                                                                                                                                 |
| [`convex/liveStudios.ts`](convex/liveStudios.ts)                                                                                                 | Whether a studio (by slug or booking token) is live, for the web app's launch gate                                                                                                                                                                                                                                            |
| [`convex/seed.ts`](convex/seed.ts), [`convex/seedStudio.ts`](convex/seedStudio.ts), [`src/seedStudios/`](src/seedStudios/)                       | Seeds: the demo studio (every environment), the test coaches and their studios (local and previews)                                                                                                                                                                                                                           |
| [`convex/demoReset.ts`](convex/demoReset.ts), [`convex/demoGuards.ts`](convex/demoGuards.ts)                                                     | The demo studios' nightly reset, and the rule that they never email or charge anyone (see [Demo studios](#demo-studios))                                                                                                                                                                                                      |
| [`convex/migrations.ts`](convex/migrations.ts)                                                                                                   | Data migrations (`@convex-dev/migrations`), run by `configure:vercel` on every deploy                                                                                                                                                                                                                                         |
| [`scripts/`](scripts/)                                                                                                                           | Vercel build tasks (`deploy:vercel`, `configure:vercel`) and local env setup                                                                                                                                                                                                                                                  |

## Invite requests

Coaches who want in join the waitlist as a coach: on the marketing site's
`/invite` (the coach lane is preselected) or the coming-soon page. They are
`waitlist` rows with `role: "coach"`; see [Waitlist](#waitlist). Send the
coach the invite code by email; see below.

## Coach sign-up is invite-only

`/sign-up/email` is rejected unless its body carries `inviteCode` equal to the
deployment's `COACH_INVITE_CODE`. The check is a Better Auth `before` hook
([`coachInvite.ts`](convex/coachInvite.ts)), so a rejected request never
reaches the user table. Both codes are hashed with SHA-256 and compared in
constant time. A missing code, a wrong one, and an unset `COACH_INVITE_CODE`
(sign-up closed) all get the same 403 `INVALID_INVITE_CODE`. Better Auth's
built-in rate limit allows 3 sign-up attempts per 10 seconds per IP, so make
the production code long and random (`openssl rand -base64 24`). Sign-in and
password reset don't need the code.

To let a coach in, give them the code out of band. To close sign-up, unset
`COACH_INVITE_CODE` on the Vercel project and redeploy (`configure:vercel`
refuses to run without it, so the build fails instead), or run
`npx convex env remove COACH_INVITE_CODE` against the deployment.

## Waitlist

`waitlist.join` is a public mutation (no sign-in). It takes an email, a role
(`coach`, or `client` for someone who trains with a coach), a city in free
text, the page's locale and a honeypot field (`website`). The email is
trimmed and lowercased and is the row's key: joining again updates the
role, city and locale, bumps `joinCount` and returns `alreadyJoined`. A
filled-in honeypot answers `joined` and stores nothing. Bad input throws a
`ConvexError` with `{ code: "INVALID_INPUT", field }`. There is no
confirmation email yet.

The web app calls it from its own server (`POST /`), but like every public
Convex function it can also be called straight on the deployment's URL.

**Export it** from the production deployment (with a production deploy key or
a logged-in CLI):

```sh
npx convex data waitlist --prod --limit 10000 --format jsonl > waitlist.jsonl
npx convex export --prod --path marvetta-export.zip   # every table, as a snapshot
```

Or open the Convex dashboard → Data → `waitlist`.

## Local development

`pnpm dev` (or `pnpm dev-marvetta` from the repo root, which also starts the
web app) runs an anonymous local Convex backend on ports **3220** (API) and
**3221** (HTTP actions), so it can run beside Is Baby Out Yet?'s on 3210/3211.
State lives in `.convex/` here. The first run calls `pnpm setup-dev`, which
provisions the backend and sets the local env
([`ensureLocalEnv.ts`](scripts/ensureLocalEnv.ts), placeholders in
[`localDevEnv.ts`](src/localDevEnv.ts)); every later `pnpm dev` fills in
anything missing.

- The local invite code is **`dev-invite`**. It is a dev placeholder, never
  the production code.
- Local backends never send email. The password-reset email is logged in the
  `pnpm dev` output (`email.skipped_local_delivery`), with the reset link on
  its own line.
- `pnpm setup-dev` also runs `pnpm seed`: the demo studio
  (`seed:seedDemoStudio`), the test coaches (`seed:seedDemoCoaches`, through
  the same invite-gated sign-up) and their studios (`seed:seedShowcase`),
  all listed in [the project README](../README.md#test-accounts). Run
  `pnpm seed` (or `seed:demo-studio`, `seed:coaches`, `seed:showcase`) to add
  them to an older backend, or to reset the coaches' locale, time zone and
  email verification. See [Seed data](#seed-data) below.
- `pnpm reset-dev` deletes the local backend's data.

## Deploy (Vercel)

There is no separate deploy: the web app's Vercel build deploys this backend.
The task graph is described in [the web README](../web/README.md#deploy-vercel).

- [`deployVercel.ts`](scripts/deployVercel.ts) pushes the functions
  (production, or the branch's preview backend with
  `--preview-name <branch>`, recreated only when the new schema rejects stored
  documents) and writes the web build's `VITE_CONVEX_URL`,
  `VITE_CONVEX_SITE_URL`, `VITE_SITE_URL`, and `VITE_HAS_DEMO_LOGIN`
  (`true` on previews, so the login page lists the test coaches). There are no Convex custom
  domains yet, so production uses its `.convex.cloud` / `.convex.site` URLs.
- [`configureVercel.ts`](scripts/configureVercel.ts) sets the deployment's
  env in one `convex env set` over stdin: `BETTER_AUTH_SECRET`,
  `COACH_INVITE_CODE`, `EMAIL_FROM`, `RESEND_API_KEY` from the Vercel project,
  plus `SITE_URL` and `VERCEL_ENV` from the deployment. A missing variable
  fails the build before anything is pushed
  ([`vercelEnv.ts`](scripts/vercelEnv.ts)). Then it starts the pending
  migrations (`migrations:runAll`) and polls `migrations:deploymentStatus`
  until they finish (five minutes at most; a failed one fails the build), as
  Is Baby Out Yet? does. Then it seeds the demo studio
  (`seed:seedDemoStudio`) on production and previews alike, and on previews
  only the test coaches and their studios (`seed:seedDemoCoaches`, then
  `seed:seedShowcase`).
- GitHub merge-queue builds skip Convex and build the web app against a
  placeholder URL.

The Vercel project needs `CONVEX_DEPLOY_KEY` (a production deploy key for
Production, a preview deploy key for Preview), `BETTER_AUTH_SECRET`,
`COACH_INVITE_CODE`, `EMAIL_FROM` and `RESEND_API_KEY`. Preview backends send
real email through Resend, with `[Preview]` in the subject and sender name.
Mail to a reserved test domain (`example.com`, `*.test`, …; see
`isReservedTestAddress` in [`emailSender.ts`](convex/emailSender.ts)) is
logged instead (`email.skipped_reserved_address`), so a reset for a seeded
coach shows its link in the deployment's Convex logs.

**Sentry:** Convex reports uncaught function errors to the
`personal-marvetta` Sentry project through its dashboard integration, which
is per deployment. In the Convex dashboard, open each deployment (production,
and the preview default) → Settings → Integrations → Sentry, paste the
`personal-marvetta` DSN, and add the tag `runtime: "convex"`.

## Schema changes

`v.optional()` is allowed only as a migration transient
(`workspace/no-undocumented-optional`), as in Is Baby Out Yet?. Production
has data, so read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`. Migrations live in
[`migrations.ts`](convex/migrations.ts): register each walker in
`runTableMigrations` and `TABLE_MIGRATION_NAMES`, test it in
`migrations.test.ts`, and run one by hand with
`npx convex run migrations:run '{"fn": "migrations:<name>"}'`.

Pending: `studios.isShowcase` is a retired optional (`@todo`) that nothing reads
or writes. `migrations:foldStudioIsShowcase` folds it into `isDemo` and
removes the key; once that has finished on production, drop the field from
`schema.ts` (and the migration's `isShowcase` reference) in its own PR.

## Tables

A studio is the tenant. Every tenant table has `studioId` and every index
starts with it, so one studio's rows are one index range. The only global
indexes are lookups by a public key: `studioHandles.by_handle`,
`studios.by_placeholderId`, `studios.by_isDemo`, `orders.by_accessToken`
(the booking link) and `studioMembers.by_userId` (my studios). Instants are
UTC milliseconds; money is integer minor units (öre for SEK, pence for GBP)
beside the order's or studio's `currency`. Coach-written text is `{ en, sv }`,
with `""` for a side not written yet; queries return both and the web picks
from the studio's `languages` (a side turned off stays stored).

| Table             | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `studios`         | Settings: name, `placeholderId` (`c-` + 6 characters without look-alikes), `handle` (null until claimed), `defaultLocale` and `languages` (the page's languages, one or both, the default among them), time zone, currency (any of `CURRENCIES`; changing it converts nothing), `feeBasisPoints`, theme + accent keys, tagline/about, location (with "how to find us"), contact, cancellation window, `bookingState` (`open` / `paused`), `isDemo` (a [demo studio](#demo-studios)), `live` |
| `studioPages`     | The page's rich content, one row per studio: bio, highlights, FAQ, testimonials (ordered lists, edited as a whole)                                                                                                                                                                                                                                                                                                                                                                          |
| `studioHandles`   | Every handle a studio has had; `isCurrent` serves the page, older ones redirect and stay reserved for that studio                                                                                                                                                                                                                                                                                                                                                                           |
| `studioMembers`   | `userId` (Better Auth) + role `owner`                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `offerings`       | `class` (a weekly rule: weekday + `HH:mm` + zone), `course` (dated sessions sold as one) or `pt` (dated slots); price, capacity, duration, level, tags, `draft` / `published` / `archived`                                                                                                                                                                                                                                                                                                  |
| `sessions`        | One dated occurrence: UTC start/end plus a snapshot of the zone and local date, capacity, `bookedCount`, `waitlistCount`, `scheduled` / `cancelled` (+ reason), `icsSequence`, optional location override                                                                                                                                                                                                                                                                                   |
| `customers`       | A person once per studio: lowercased email, locale, marketing consent time, private notes, and totals kept by `refreshCustomerTotals` (bookings, lifetime value in the studio's current currency, last visit)                                                                                                                                                                                                                                                                               |
| `orders`          | One purchase (a session or a whole course): its own `currency` (the studio's when booked, kept after a currency change), status `pending` / `paid` / `refunded` / `partiallyRefunded` / `cancelled`, total, refunded, platform fee, method `card` / `swish` / `on_site`, and the booking link's `accessToken`                                                                                                                                                                               |
| `bookings`        | One seat in one session: `held` / `confirmed` / `cancelled` / `attended` / `noShow`, `cancelledBy`, the seat's share of the order (`priceOre`) and the session's start, copied for history and stats                                                                                                                                                                                                                                                                                        |
| `waitlistEntries` | A queue place for a full session, or for a whole course (`sessionId` null): `waiting` / `offered` / `promoted` / `expired`                                                                                                                                                                                                                                                                                                                                                                  |
| `inviteRequests`  | "Request an invite" from the marketing site: name, lowercased email (one row per email, `by_email`), studio or discipline, message, the site's language, `requestCount`; not a tenant table (no studio yet). See [Invite requests](#invite-requests)                                                                                                                                                                                                                                        |
| `demoSeeds`       | One row per [demo studio](#demo-studios): which seed it is made from (`seed`) and when the reset last seeded it (`seededAt`, null while a reset runs); every row created after `seededAt` is a visitor's                                                                                                                                                                                                                                                                                    |

Uniqueness (handles, placeholder ids, one customer per email per studio) is
checked by index lookup in the mutation that writes.

## Access layers

- **Owner functions** use `studioQuery` / `studioMutation` from
  [`studioAccess.ts`](convex/studioAccess.ts) (convex-helpers custom
  functions). They take `studioId`, require a signed-in coach with a
  `studioMembers` row, and hand the handler `ctx.studio` plus a `ctx.db`
  wrapped in row rules: other studios' rows read as missing and refuse
  writes, other studios' `studios` rows are invisible, and tables without a
  rule are closed. `getOwn(ctx.db, { table, id })` turns "missing or someone
  else's" into `NOT_FOUND`. `coachQuery` / `coachMutation` are for the few
  calls before a studio exists (`studios.mine`, `studios.create`).
- **Public functions** ([`publicStudio.ts`](convex/publicStudio.ts),
  [`booking.ts`](convex/booking.ts)) need no sign-in. They resolve a studio
  by slug (current handle → page, old handle or claimed placeholder id →
  redirect) and return only the DTOs in [`publicDto.ts`](convex/publicDto.ts):
  published offerings and their sessions, never drafts, customers, totals or
  fees. Booking mutations also run on the tenant-wrapped db of the studio
  they resolved.
- **Errors** are `ConvexError({ code, message })` with a code from
  [`src/errors.ts`](src/errors.ts) (`SESSION_FULL`, `HANDLE_TAKEN`,
  `CANCELLATION_WINDOW_PASSED`, …), so the web app translates by code.
- Queries never read the clock: anything time-based takes `now` from the
  client (round it to the minute so the cache is shared). Mutations use
  `Date.now()`.

## Functions

**Public** (no sign-in)

- `publicStudio.page({ slug })`: `{ kind: "studio", studio, page, offerings }`, `{ kind: "redirect", handle }` or null.
- `publicStudio.demo()`: the marketing site's demo studio page (`studio.demo` true, like every demo studio's).
- `publicStudio.sitemapHandles()`: every studio's current handle, for `sitemap.xml` (placeholder ids and old handles left out).
- `inviteRequests.submit({ name, email, studio, message, website, locale })`: "Request an invite". Trims and checks the fields ([`src/inviteRequest.ts`](src/inviteRequest.ts); bad input is `INVALID_INPUT`), stores one row per email (`received`) or updates it and counts the request (`alreadyReceived`). A filled-in `website` (the honeypot) answers `received` and stores nothing.
- `publicStudio.schedule({ slug, now, weeks })`: the next 1–6 weeks of published sessions, grouped by local date, with spots left, `open` / `full` / `cancelled` / `started` and whether the queue is open. It takes the page's slug, so a page loads it beside `page`; a slug that redirects or is unknown gets null.
- `publicStudio.offering({ offeringId, now })`: an offering with its sessions (all of a course's), and for a course whether it can still be booked. Ids come straight from the URL: anything that isn't a published offering's id is null.
- `publicStudio.session({ sessionId, now })`: one session with its offering and studio (null for an id that isn't one).
- `booking.bookSession({ sessionId, customer })` / `booking.bookCourse({ offeringId, customer })`: book with name (≤ 120 characters), email (≤ 254), locale and marketing consent; returns the booking view (below). At a demo studio one email gets `DEMO_BOOKINGS_PER_EMAIL` (5) bookings between two resets (`DEMO_LIMIT_REACHED`).
- `booking.joinWaitlist({ offeringId, sessionId | null, customer })`: queue for a full session or course; returns the place.
- `booking.byToken({ token, now })` / `booking.cancel({ token })`: the booking link: view, and cancel inside the window with a full refund.

The booking view has the order, customer, studio, offering, every booked
session (id, UTC start/end, zone, `icsSequence`, location) and whether and
until when the client may cancel: what the confirmation screen and the
`.ics` file need. Build the file with `buildIcs` from [`src/ics.ts`](src/ics.ts)
(UID `{sessionId}@marvetta.com`, UTC times, `SEQUENCE`).

**Owner** (`studioId` + membership)

- `studios.mine()`, `studios.create({ name, defaultLocale, languages, timeZone, currency })` (signed-in coach; `languages` is one or both locales with `defaultLocale` among them), `studios.settings()`, `studios.updateSettings({ settings })` (a currency change schedules `studios.refreshTotalsPage`, which recounts clients' lifetime values in the new currency a page at a time), `studios.updatePage({ page })`, `studios.checkHandle({ handle })`, `studios.claimHandle({ handle })` (claim or rename; old names redirect), `studios.setBookingState({ bookingState })`, `studios.setLive({ live })` (open the public pages while the site is gated).
- `offerings.list({ now })`, `offerings.get({ offeringId, now })`, `offerings.create({ kind, offering })` (a draft; it and `update` and `publish` need a title in one of the studio's languages: text in a language turned off doesn't count), `offerings.update({ offeringId, offering })`, `offerings.publish({ offeringId })`, `offerings.withdraw({ offeringId, status: "draft" | "archived" })`, `offerings.addSessions({ offeringId, sessions })` (course and PT dates on the studio's clock), `offerings.removeSession({ sessionId })` (unbooked only).
- `schedule.range({ from, to })` (≤ 35 days, grouped by date), `schedule.past({ now, paginationOpts })`, `schedule.session({ sessionId })` (roster with customers, payment state and the queue).
- `roster.setAttendance`, `roster.cancelBooking({ bookingId, refund })`, `roster.cancelOrder({ orderId, refund })` (what is left of a course; `roster.orderToCancel({ orderId, now })` reads the seats still to come and their shares for its dialog), `roster.cancelSession({ sessionId, reason })` (everyone refunded, `icsSequence` bumped), `roster.promoteFromWaitlist({ entryId })`, `roster.markOrderPaid({ orderId })`. A refund is `{ kind: "full" }`, `{ kind: "partial", amountOre }` or `{ kind: "none" }`.
- `clients.list({ order: "name" | "newest", paginationOpts })`, `clients.get({ customerId })` (orders and queue places carry their offering's title), `clients.updateNotes({ customerId, notes })`.
- `dashboard.stats({ now })`: revenue this and last month in the studio's currency (orders in another, from before a currency change, are listed apart in `revenue.otherCurrencies`, never added in), bookings this week, attendance and fill over the past 8 weeks, today's sessions, new clients this month, in the studio's zone.

**Internal**: `sessionGeneration.expandAll` (the cron, every 6 hours) and
`expandStudio`; `demoReset.nightly` (the cron, hourly; works at 04:00
Stockholm time), `demoReset.resetAll({ force })` and
`demoReset.resetStudio({ studioId, force })`; the seeds below.

## Time zones

A weekly class is stored as weekday + local `HH:mm` + zone and expanded
into sessions 12 weeks ahead in that zone, one date at a time, so a Tuesday
18:30 class stays at 18:30 across the Swedish switches (tested on 28 March
and 31 October 2027). A local time skipped in spring moves forward by the
gap; an ambiguous autumn time takes the first occurrence. The maths is in
[`src/zonedTime.ts`](src/zonedTime.ts) (Intl only, no date library). Each
session keeps its own zone and local date, so changing the studio's zone
never moves sessions already sold. Changing a class's day, time or length
regenerates its unbooked future sessions; booked ones stay.

## Seed data

Seed content lives in plain modules under
[`src/seedStudios/`](src/seedStudios/) and every date is relative to when
the seed runs. [`convex/seedStudio.ts`](convex/seedStudio.ts) turns it into
rows through the same helpers the app uses, in small transactions.

- `seed:seedDemoStudio` (every environment, production included): the
  public demo studio, Norrsken Studio at `/norrsken-studio`, owned by a
  sentinel user nobody can sign in as. It makes the studio once (refusing a
  handle held by a studio that isn't a demo), then resets it (below).
- `seed:seedDemoCoaches` (local and previews): the test coaches, one
  mutation each.
- `seed:seedShowcase` (local and previews, after the coaches): Elin's Kraft
  Muay Thai (SEK, Swedish and English) and Hannah's London Pilates studio
  (GBP, English only), made once each and then reset; see
  [Test accounts](../README.md#test-accounts).

## Demo studios

`studios.isDemo` marks the studios we seed to show Marvetta off: the public
demo everywhere, and the test coaches' studios locally and on previews.
Real studios are made with `false` (`studios.create`) and never get it: the
demo seed refuses a handle held by a non-demo studio, and the reset refuses
any studio without the flag and a `demoSeeds` row. A demo studio's page
says it is one and lets visitors try every theme (`PublicStudio.demo`).

**Booking is real.** Visitors book drop-ins, PT and courses, cancel, queue
for a full class, open the booking link and download the `.ics`, through the
same functions as any studio. One email gets `DEMO_BOOKINGS_PER_EMAIL` (5)
bookings between two resets.

**Never email, never charge.** A demo studio must never send email and
never take a real payment: anyone can book it with any address, and its
bookings vanish at night. Public booking asks `bookingEffectsFor(studio)`
([`demoGuards.ts`](convex/demoGuards.ts)) how to take payment and whom to
tell; demo studios get `DEMO_BOOKING_EFFECTS`, which pay at the studio and
notify no one. When Stripe Checkout or confirmation emails arrive, they go
into `LIVE_BOOKING_EFFECTS` only, and any other code that mails a client
or moves money checks `isDemoStudio` first. `demoReset.test.ts` holds the
rule.

**The nightly reset** ([`demoReset.ts`](convex/demoReset.ts)), like Is
Baby Out Yet?'s homepage demo. Convex crons run in UTC, so
`demoReset.nightly` runs hourly and acts only in the hour from 04:00
Stockholm time, summer and winter. For each `demoSeeds` row it:

1. skips the studio if a visitor booked, cancelled or queued there in the
   last hour (anything newer than `seededAt`); the next night catches it.
   Otherwise it pauses booking and clears `seededAt`;
2. deletes the studio's queue places, bookings, orders, clients and
   sessions, and offerings that aren't the seed's, 256 rows per mutation;
3. puts settings (theme, accent, copy, languages, currency, window…), the
   page and the handles back as seeded, and re-creates the seed's
   offerings (keeping their ids), sessions and clients relative to the new
   day: history from `historyWeeks` back, classes to the horizon;
4. seeds bookings one offering per mutation, then the scenarios (sick day,
   refunds, a full class with a queue), reopens booking and sets
   `seededAt`.

The studio's id, placeholder id, owner and `live` never change, so manage
URLs keep working. A reset that stopped half-way leaves booking paused; the
next run starts over. A studio that fails is logged
(`demoReset.failed`) and the others still run. The seeds reset on every
deploy too, so a fresh preview shows today's data. To reset by hand:

```sh
npx convex run demoReset:resetStudio '{"studioId": "<id>", "force": true}'   # one studio, even if in use
npx convex run demoReset:resetAll '{"force": false}'                           # every demo studio
```

Against a preview, add `--preview-name <branch>` and run it with the
Vercel project's preview `CONVEX_DEPLOY_KEY`. Without the key, a push that
touches Marvetta redeploys the preview, and its seed resets every demo
studio a visitor hasn't used in the last hour.
