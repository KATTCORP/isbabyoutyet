# Marvetta

Booking pages for independent coaches: a coach launches a branded studio page
in minutes, and their clients book classes, courses and personal training and
pay with Swish or card in under 30 seconds. Operated by KATTCORP AB
([hello@marvetta.com](mailto:hello@marvetta.com)).

[marvetta.com](https://marvetta.com) is the marketing site: the landing
page, features, pricing, a guided demo, FAQ, a help centre, about, contact
and the legal drafts, with **Join the start list** (the waitlist) as the
main call to action and **Coach sign in** in the nav; see
[the web README](web/README.md#marketing-site). Until launch it sits behind
a **launch gate** (below): visitors without early access see only the
coming-soon page with the waitlist at `/`. Waitlist entries land in the
`waitlist` table (see [the backend README](backend/README.md#waitlist)).
Coaches sign up with an invite code, sign in,
create their studio and run it from the manage app at `/studio` (schedule,
rosters, offerings, clients, settings). Each studio's public site lives at
`marvetta.com/{slug}` (try [`/kraftmuaythai`](http://localhost:3003/kraftmuaythai)
or the demo at [`/norrsken-studio`](http://localhost:3003/norrsken-studio)):
its schedule, offerings and booking, in the coach's theme; see
[the web README](web/README.md#studio-site). The booking domain (studios,
offerings, sessions, bookings, waiting lists, refunds) is in
[the backend](backend/README.md). Payments come later: until then clients
pay at the studio, and the site says so.

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@marvetta/web` | TanStack Start app: coming-soon page and waitlist, launch gate, `/early-access`, marketing site, auth pages, the coach's manage app at `/studio`, each studio's public site at `/{slug}`, Vercel deploy |
| [`backend/`](backend/README.md) | `@marvetta/backend` | Convex: Better Auth, invite-only coach sign-up, profiles, studios and bookings, the waitlist |

Run `pnpm dev-marvetta` from the repo root to start both: the web app at
[localhost:3003](http://localhost:3003) and a local Convex backend on ports
3220/3221. The first run sets both up and seeds the test coaches below. Sign
up at [/auth/signup](http://localhost:3003/auth/signup) with the invite code
**`dev-invite`**; password-reset emails are printed in the backend output
instead of sent.

The auth setup is copied from [Is Baby Out Yet?](../isbabyoutyet/README.md)
and slimmed down, not shared: a `packages/auth` can be extracted once both
apps have settled what they need.

## Launch gate

Until launch, production shows only `/` (the coming-soon page and its
waitlist) to the public. Everything else, pages, API routes and server
functions alike, answers a plain 404. The check is global request middleware
in [`web/src/start.ts`](web/src/start.ts) (logic in
[`web/src/lib/launch-gate.ts`](web/src/lib/launch-gate.ts)), so a gated page
never renders.

- **When it's on:** in production, until `MARVETTA_LAUNCHED=true` is set on
  the Vercel project. It's off in `vite dev` and on Vercel previews, so
  testing works there. `MARVETTA_GATE=on` (or `off`) forces it either way.
  Any other environment is gated: it fails closed.
- **Always open:** `/`, `/early-access`, `/robots.txt`, `/sitemap.xml`,
  `/favicon.svg` and Vite's `/assets/*` (Vercel serves static files before
  the app anyway). `/` needs nothing else: the waitlist form posts to `/`,
  and the language switch only sets a cookie.
- **Live studios:** a studio its coach has made live (Settings → Booking →
  Early access, `studios.live`) is open to everyone while gated: `/{slug}`
  and everything under it, and its booking links' calendar files
  (`/api/bookings/{token}/calendar`). The gate asks Convex
  (`liveStudios.bySlug` / `byBookingToken`), remembers each answer for 30
  seconds per server instance, and keeps the page shut if the lookup fails
  or takes over 3 seconds. Live studios' pages are still `noindex`.
- **Early access:** [`/early-access`](https://marvetta.com/early-access) is
  unlisted. Entering the coach invite code (`COACH_INVITE_CODE`, compared in
  constant time) sets an httpOnly, Secure, SameSite=Lax cookie for 90 days.
  The cookie holds an HMAC-SHA256 token keyed by `BETTER_AUTH_SECRET`, never
  the code. Rotating the invite code locks every browser out again. "Lock
  again" on the same page clears the cookie. Without either variable on the
  server, nobody can unlock.
- **Not a secret API:** the gate hides the website. Convex's public queries
  and mutations stay reachable on the deployment's own `.convex.cloud` URL
  for anyone who finds it, so don't rely on the gate to protect data.

To launch, set `MARVETTA_LAUNCHED=true` on the Vercel project's Production
environment and redeploy.

## Search engines

Only `/` may be indexed. Every other response carries `X-Robots-Tag:
noindex`, and every other page has `<meta name="robots" content="noindex">`.
`robots.txt` allows crawling everywhere, so crawlers can see the noindex, and
the sitemap lists only `/`.

## Live preview

**https://marvetta-git-preview-marvetta-alex-katts-projects.vercel.app**
always runs what is on `main`, without the launch gate and with the test
accounts below: the place to look at everything. The
[`marvetta-live-preview`](../../.github/workflows/marvetta-live-preview.yml)
workflow resets the `preview/marvetta` branch to `main` plus one commit
(which writes `main`'s SHA to `web/.live-preview`, so Vercel sees a change)
on every push to `main` that touches `projects/marvetta/`, and Vercel deploys
it. A draft PR from that branch holds the links; never merge it. Run the workflow by hand
(`gh workflow run marvetta-live-preview`) to redeploy without a Marvetta
change, for example after a shared package changed.

## Test accounts

Local backends and Vercel previews have these coaches, never production. The
login page (in `vite dev` and on previews) has a **Test account** dropdown
that signs in as the one you pick. They live in
[`backend/src/seedCredentials.ts`](backend/src/seedCredentials.ts), and their
studios in [`backend/src/seedStudios/`](backend/src/seedStudios/); keep this
table in sync. Every password is `password`. Each studio wears the theme that
suits it. Their studios are demo studios too (below): bookable by anyone,
and reset to their seed every night and on every deploy, so changes Elin or
Hannah make in the manage app last until then.

| Coach | Email | Account | Studio state |
| --- | --- | --- | --- |
| Elin Andersson | `elin.andersson@example.com` | Swedish (`sv`), Europe/Stockholm, verified email | **Kraft Muay Thai** at `/kraftmuaythai` (`/elin-muaythai` redirects): a busy Södermalm studio in the Fight Night theme, in SEK, bilingual (`languages: ["sv", "en-GB"]`, Swedish first, so the page has a language switch), platform fee 0. Five weekly classes from 10 weeks back to 12 ahead, a mums-with-baby course running now and the next one booking, a sold-out intro course with 3 queueing, PT slots, a draft and an archived offering; ~46 clients (some English-speaking, with notes and marketing consent), attended / no-show / client-cancelled bookings, full and partial refunds, a coach's sick day with everyone refunded, this week's women's class full with 3 on the waiting list, card, Swish and pay-at-studio orders |
| Hannah Price | `hannah.price@example.com` | English (`en-GB`), Europe/London, unverified email (a fresh sign-up) | **Hannah Price Pilates**, London, in the Sunrise Mat theme, priced in GBP, still on its placeholder id (no handle claimed): an English-only page (`languages: ["en-GB"]`: single fields in the editors, no language switch, the whole page in English), no testimonials, one weekly class, a course starting in three weeks, a draft, four clients and a handful of bookings. The early state |
| Åsa Lindqvist-Öberg | `asa.lindqvist-oberg@example.com` | English with a Stockholm time zone, verified email, a long name with Swedish letters | No studio: the onboarding state |

### The demo studio

**Norrsken Studio** at `/norrsken-studio` (Botanical Press theme, SEK, bilingual, Swedish first) is
the public demo the marketing site links to (`publicStudio.demo`), and its product shots draw its seed
content (`DEMO_STUDIO`) too. Unlike the test accounts it exists in
**every** environment, production included: `configureVercel.ts` runs
`seed:seedDemoStudio` on each deploy, which creates it once and resets it to
its seed. Nobody can sign in as its owner, and its handle is reserved for it.

Like the test coaches' studios it is a **demo studio** (`studios.isDemo`):

- **Bookable for real.** Visitors book drop-ins, PT and courses, cancel,
  queue for a full class (the next Saturday sweat is seeded full), open the
  booking link and download the `.ics`. It has ~20 made-up `@example.com`
  clients with six weeks of history, so the schedule looks lived in.
- **Wiped every night.** At about 04:00 Stockholm time a cron deletes
  visitors' bookings, orders, clients and queue places and re-seeds the
  studio relative to the new day (`backend/convex/demoReset.ts`; see
  [the backend README](backend/README.md#demo-studios)). A studio a visitor
  used in the last hour waits for the next night.
- **No email, no money.** Demo studios never send email and never take a
  real payment; the booking step, the booking link and the page's banner say
  so. One email gets five bookings a day there.
- **Try any theme.** Its page takes `?theme=` and `?accent=` and floats a
  **Try a theme** switcher, so visitors can see it in every look (see
  [the web README](web/README.md#themes)).

`@example.com` can never receive mail, so a password reset for a test coach
is logged instead of sent: in the `pnpm dev` output locally, and in the
preview deployment's Convex logs (`email.skipped_reserved_address`) on
Vercel, with the reset link in the text.

A backend set up before the seed existed doesn't have them yet: run
`pnpm seed` in `backend/` while `pnpm dev` runs.

### Seed data for every feature

Every feature ships with realistic seed data in
[`backend/convex/seed.ts`](backend/convex/seed.ts) (content in
[`backend/src/seedStudios/`](backend/src/seedStudios/)), so a fresh local backend
or preview can show all of it without anyone clicking through sign-up
first. Seed each state the UI can show (empty and full, both languages,
edge cases like long names or a fully booked class), with names, prices and
times that look like a real Swedish coaching studio rather than "Test 1".
Seed through the app's own functions where they exist, keep the seed
idempotent (it runs on every preview deploy), and never run it on
production; the one exception is the public demo studio, whose clients are
made up (`@example.com`). Add new test accounts to the table above.

## Domain language

- **Coach:** an independent trainer who runs a studio on Marvetta. Coaches
  are the only accounts for now, and sign up by invite. _Avoid:_ user,
  instructor, admin.
- **Invite code:** the code a coach enters to sign up
  (`COACH_INVITE_CODE`). _Avoid:_ access code, password.
- **Studio:** the tenant: a coach's business and its branded booking page
  at `marvetta.com/{slug}`. _Avoid:_ shop, profile.
- **Languages:** the languages a studio writes its page in: one (`["sv"]`,
  `["en-GB"]`) or both, with the main one (`defaultLocale`) among them. The
  app and booking always speak both; a single-language studio's page is all
  in its language, chrome included, with no switch. Text in a language
  turned off stays stored. _Avoid:_ locale (in UI copy).
- **Currency:** what a studio prices in (SEK, NOK, DKK, EUR, GBP, USD, CHF,
  PLN). Changing it converts nothing; every order keeps the currency it was
  paid in, and revenue is never added across currencies.
- **Handle:** the name a studio claims (`kraftmuaythai`), 3–30 of
  `[a-z0-9-]`, not starting `c-`, not a reserved word
  (`RESERVED_HANDLES` in [`backend/src/handles.ts`](backend/src/handles.ts),
  which the web's top-level routes must stay inside). It can be renamed any
  time; old handles redirect and stay the studio's. _Avoid:_ username, slug
  (the slug is whichever of handle or placeholder id the page lives at).
- **Placeholder id:** `c-` plus six characters, the studio's address from day
  one; redirects to the handle once one is claimed.
- **Offering:** something to book. A **class** recurs weekly (drop-in, one
  session at a time); a **course** is a fixed set of dated sessions sold as
  one; **PT** is one-to-one, booked by dated slot. _Avoid:_ product, service,
  event.
- **Session:** one dated occurrence of an offering, with its own capacity.
  _Avoid:_ event, slot (except for PT), class (for one date).
- **Client:** a person who books at a studio; stored once per studio as a
  `customers` row with that studio's consent and notes. _Avoid:_ user,
  member, customer (in UI copy).
- **Order:** one purchase (a session, or a whole course) and its payment and
  refund state. **Booking:** one seat in one session; a course order has one
  per session.
- **Waiting list:** the queue for a full session, or for a full course as a
  whole. The coach promotes from it when a seat frees up.
- **Waitlist:** people waiting for Marvetta itself to open, joined from the
  coming-soon page (the `waitlist` table). Not a session's waiting list
  (`waitlistEntries`).
- **Live studio:** a studio whose public pages are open while marvetta.com is
  still behind the launch gate (`studios.live`). New and seeded studios
  start not live.
- **Cancellation window:** hours before the start until which a client may
  cancel themselves (from the booking link) and get their money back.
- **Booking link:** the client's private link (`orders.accessToken`) to see
  a booking, add it to a calendar and cancel it.

## Deploy (Vercel)

The launch gate reads `COACH_INVITE_CODE` and `BETTER_AUTH_SECRET` from the
web server's environment too, for `/early-access`.

The app has its own Vercel project, `marvetta`, with Root Directory
`projects/marvetta/web`. Each build deploys the Convex backend first, then
builds the web app against it; see [the web README](web/README.md#deploy-vercel)
and [the backend README](backend/README.md#deploy-vercel) for the task graph,
the env vars the project needs, and the per-deployment Sentry step in the
Convex dashboard.
