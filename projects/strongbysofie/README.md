# Strong by Sofie

Sofie's muay thai-based mammaträning and tjejträning in Malmö. The home page
presents her training and, once she has opened a course for booking, lists
the courses with the places left; each course is booked through a form at
`/book/<slug>` (the slug follows the course's title and year; old ones
and the course's id redirect to it). Nothing is paid online: participants pay by Swish or bankgiro, and she marks
bookings paid at `/admin`, which sends the receipt. Live at
[strongbysofie.se](https://strongbysofie.se)
([`backend/src/site.ts`](backend/src/site.ts) names that address; the old
`strongbysofie.katt.dev` redirects to it).

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@strongbysofie/web` | TanStack Start app: the page, i18n (`sv` base, `en`), Vercel deploy |
| [`backend/`](backend/README.md) | `@strongbysofie/backend` | Convex: auth, admins, courses, bookings without online payment, receipts; deploy scripts |
| [`email/`](email/README.md) | `@strongbysofie/email` | The emails in the site's Noir look (React Email): booking confirmation, admin notification, receipt, password reset |

From the repo root, `pnpm dev-sofie` runs both: the site on
[localhost:3004](http://localhost:3004) and an anonymous local Convex backend
on ports 3230/3231.

## Live preview

**https://test.strongbysofie.se** always runs what is on `main`, with the seeded courses and the demo login
below: the place to try things without touching the real site. The
[`strongbysofie-live-preview`](../../.github/workflows/strongbysofie-live-preview.yml)
workflow resets the `preview/strongbysofie` branch to `main` plus one commit
(which writes `main`'s SHA to `web/.live-preview`, so Vercel sees a change) on
every push to `main` that touches `projects/strongbysofie/`, and Vercel
deploys it. The domain is pinned to that branch in the Vercel project, and
the build is made for it (`LIVE_PREVIEW_SITE_URL` in
[`backend/src/site.ts`](backend/src/site.ts)), so sign-in and email links
use it; the branch's own `vercel.app` URL redirects there (`308`). Like
every preview, its pages say `noindex`. Each deploy empties the demo data and seeds it again, so whatever
was booked or edited there is gone after the next push; accounts are kept. A
draft PR from that branch holds the link; never merge it. Run the workflow
by hand (`gh workflow run strongbysofie-live-preview`) to redeploy without a
Strong by Sofie change, for example after a shared package changed.

## Demo login

Local and preview backends seed one admin, `test@example.com` / `password`
("Demo Admin", [`backend/src/seedCredentials.ts`](backend/src/seedCredentials.ts)).
There, `/auth/login` starts filled in with it and says so; sign in and go to
`/admin`. Production never has it: its backend isn't seeded and its build
gets `VITE_HAS_DEMO_LOGIN=false`, so the form starts empty.

`pnpm --filter @strongbysofie/backend seed` re-seeds (idempotent: it also
makes the account an admin again). `pnpm reset-dev` wipes the local backend.
Where the demo login exists (local and previews, never production), the
booking form, the new-course form and the seller settings also have a
"🧪 Fyll i testdata" button that fills them in with made-up values, without
sending anything.

The same backends get [demo data](backend/README.md#demo-data): courses with
a limited number of spots, made-up bookings in every state and seller
details, so receipts can be issued straight away.

## Domain language

- **Course:** a round of training (about six weeks) on one or more weekdays,
  e.g. mammaträning on Tuesdays and Thursdays. Courses live in Convex and
  admins edit them at `/admin`; a draft is never shown publicly. _Avoid:_
  event.
- **Single class:** a course of one week with one session day, e.g. a class
  between Christmas and New Year. Nothing else sets it apart; emails and
  receipts name it by its date.
- **Session day:** one weekday a course meets. A participant books one or
  more of them, and the price follows how many.
- **Spots:** how many participants each session day of a course takes
  (`spotsPerSession`), counted per day: "8 on Tuesdays, 8 on Thursdays". A
  course without the number has no limit. **Spots left** on a day is that
  minus its booked and paid bookings.
- **Booking:** one participant's place on a course, on the session days
  they chose. Nothing is paid online. It is **booked** (the place is held;
  the participant pays by Swish or bankgiro), then **paid** (she marked it so
  at `/admin` when the money arrived), **free** (she let the participant in
  for free) or **cancelled** (she cancelled it,
  which frees its spots). The person who booked has no account: the booking has its
  own page, `/booking/<token>`, which the confirmation and receipt emails
  link to and which shows where it stands. _Avoid:_
  order, registration.
- **Receipt:** what a booking gets when it is marked paid: a number in the
  year's series (`2027-001`; the site's first ones were `SBS-2027-0001`)
  and a fixed copy of who sold what to whom, emailed to the participant,
  also for friskvårdsbidrag. "Markera som betald" suggests the series' next
  number, which Sofie may change to carry on from receipts she wrote by hand. There
  is no invoice.
- **Let in for free:** "Släpp in gratis", under "Markera som betald", for a
  participant Sofie doesn't charge. After a question the booking is **free**:
  final, it keeps its place like a paid one, and the participant gets an
  email that it's free. No receipt: a free place isn't a sale, so the
  receipt series stays one of real payments. Admin shows it as "Gratis".
- **Seller details:** Sofie's business as receipts print it (name,
  organisation number, address, F-skatt, VAT), and the **payment details**
  saved with them: her bankgiro and Swish numbers and how many days a
  booking has to pay in. She saves them at `/admin`; they are not in this
  repo. With a bankgiro or Swish number saved, the confirmation email and
  the booking's page say what to pay, where, marked with the booking
  reference, by when (and, with a Swish number, the booking's page opens
  Swish with it all filled in); without, they say Sofie emails how to pay. Her
  VAT setting also puts a line under the prices on each course's booking
  page and under its total, and under the price in the confirmation and
  the admins' notification: "Inkl. 6% moms" (her rate) when registered,
  "Ingen moms tillkommer" when not, nothing until the details are saved.
  A registered seller's receipts add her VAT number (momsreg.nr).
  The home page's cards leave it out. Prices are stored VAT included, and
  the admin course form's price labels follow the same setting: "Pris (kr,
  inkl. 6% moms)", "Pris (kr)" with a note that no VAT is added, or "Pris
  (kr, inkl. eventuell moms)" with a link to the settings until they are saved.
- **Personnummer and address:** not asked for. A receipt, for
  friskvårdsbidrag too, needs only the buyer's name. The only personnummer
  stored is the seller's organisation number (a sole trader's is her
  personnummer), encrypted. See
  [Personal data](backend/README.md#personal-data).
- **Admin:** an account whose `userProfiles.isAdmin` is set by hand (see
  [the backend README](backend/README.md#admins)). Admins sign in at
  `/auth/login` and run everything at `/admin`: courses, bookings, customers
  and the seller details.
- **Customer:** everyone who booked with one email address. Not stored:
  the admin reads customers off the bookings.

## Connect an AI agent

An admin can let an AI agent such as Claude add and edit courses, many at
once (a term's rounds, or Sofie's past rounds as `closed` courses), through
the MCP server at `https://strongbysofie.se/api/mcp`. Make a personal API
key at `/admin/advanced/api-keys` ("Avancerat → API-nycklar"; it is shown once), then for
Claude Code:

```sh
claude mcp add --transport http strongbysofie https://strongbysofie.se/api/mcp --header "Authorization: Bearer <key>"
```

The agent can only manage courses (new ones start as drafts), never
bookings or anyone's details; every call is listed on that page under
"Senaste API-anrop". Revoke a key there, or remove someone's admin flag,
and it stops working at once; resetting or changing the password revokes
all of that account's keys too, and signs out its other sessions. Details, Claude Desktop and the limits:
[MCP server](backend/README.md#mcp-server-for-ai-agents).

## The admins' calendar

Every class of every course (drafts marked as such), with how many are
booked, as a calendar each admin subscribes to in Google Calendar, on
their iPhone or Mac: the "Kalender" card at `/admin/settings` has the
admin's own address, how to add it, and "Byt länk" to replace it (other
admins' addresses keep working). No sign-in, but the address is a long
secret, and the calendar holds counts only, never names. Calendar apps
fetch it again on their own schedule (Google every few hours), so the
exact numbers are in admin. Details:
[web](web/README.md#the-admins-calendar-of-every-class),
[backend](backend/README.md#admin-calendar).

## Photos

Sofie's own photos and clips, from her classes at Malmö Muay Thai. Both
folders are in Git LFS.

| Path | What |
| --- | --- |
| [`photos/originals/`](photos/originals/) | The files as Sofie sent them (HEIC, PNG, MOV), untouched. Not fetched by default: [`.lfsconfig`](../../.lfsconfig) excludes the folder so deploys and fresh clones skip its 80 MB. Get them with `git -c lfs.fetchexclude=none lfs pull --include="projects/strongbysofie/photos/originals"`. |
| [`web/public/photos/`](web/public/photos/) | What the site serves: WebP at most 1400 px wide (quality 78), and the two clips as silent 540×960 H.264. |

[`web/src/lib/photos.ts`](web/src/lib/photos.ts) is the catalogue: one entry
per photo with its size, alt text in both languages, and a note on where in
the frame the people are, which matters because nearly all of them are tall
phone photos. Pages pick photos by key. A new photo needs a web copy in
`web/public/photos/`, an entry there, and `photo_alt_*` in both message
files.

Every photo is drawn by `PhotoImage`
([`web/src/components/photo-image.tsx`](web/src/components/photo-image.tsx)).
On Vercel it asks Vercel's image optimizer for the width the browser needs
(`srcset`, AVIF or WebP); Vercel resizes on first request and keeps the
result, so no build processes an image. Under `pnpm dev-sofie` there is no
optimizer and the files are served as they are. The allowed widths are
`PHOTO_WIDTHS` in [`web/src/lib/photo-url.ts`](web/src/lib/photo-url.ts),
which the build hands to Vercel.

Only Sofie is named in alt text and captions, and only in the photos the
catalogue marks as her.

## Deploy

Vercel project `strongbysofie`, Root Directory
`projects/strongbysofie/web` with files outside it included, functions in
`dub1`, Git LFS on (the photos), domains `strongbysofie.se` (the site's own) and `strongbysofie.katt.dev` (redirects). Convex project `strongbysofie`,
production in `eu-west-1`. Sentry project
`personal-strongbysofie` (org `trpclabs`).

**Sentry** gets every error and every log line, from one project
([Logs](https://trpclabs.sentry.io/explore/logs/?project=4512602046464000),
[Issues](https://trpclabs.sentry.io/issues/?project=4512602046464000)):

| From | What | How |
| --- | --- | --- |
| The browser | Errors, the router's caught errors, traces. Not its `console`: nothing there is worth shipping from every visitor | `web/src/instrument.client.ts` (`VITE_SENTRY_DSN`) |
| The Vercel functions (pages, server functions, `/api/mcp`) | Errors, traces, and every `console` line as Sentry Logs | `web/src/instrument.server.ts`, `wrapFetchWithSentry` in `web/src/server.ts`, the global middleware in `web/src/start.ts` |
| Convex: failures | Every function that fails. Not a booking refused for something the person can fix (a full day, a mistyped address): `bookings.start` answers those instead of throwing. A booking email that failed for a reason of ours is an error-level log line (next row), which a Sentry Logs alert watches ([backend Alerts](backend/README.md#alerts)) | Convex's Sentry exception integration, per deployment ([backend Deploy](backend/README.md#deploy-vercel)) |
| Convex: log lines (production) | Every `console` line (`booking.confirmation_undeliverable`, `email.webhook_event`, …) as Sentry Logs, with `runtime: convex`, `convex.function`, `convex.request_id`, `convex.event` and the deployment as attributes | Convex's webhook log stream → `/api/logs/convex` on the site ([web](web/README.md#convex-logs)), set up by `pnpm setup:log-stream` ([backend Deploy](backend/README.md#deploy-vercel)) |
| The build | Source maps for each release | `SENTRY_AUTH_TOKEN` ([`packages/sentry`](../../packages/sentry/README.md)) |

Booking tokens, API keys, email addresses, phone numbers (as stored, and
Swedish mobiles as people type them), personnummer and password-reset links
are cut out of all of it but Convex's failures, which go straight to Sentry
(`redactSecrets` in `web/src/lib/redact-booking-token.ts`, on top of
`redactPersonalData` from
[`packages/sentry`](../../packages/sentry/README.md)). The SDK sends straight
from the function, so no Vercel log drain is needed. Preview backends keep
their log lines in the Convex dashboard only: they come and go with each
branch, and none has a stream.

[`web/vercel.json`](web/vercel.json) runs the same Turbo pipeline as Is Baby
Out Yet?: `deploy:vercel` pushes Convex and writes the web build's env, then
`build:vercel` and `configure:vercel` run side by side. Previews get a Convex
preview deployment per branch.

**Every variable is required** (except `PERSONAL_DATA_KEY` and
`RESEND_API_KEY` on previews, and `RESEND_WEBHOOK_SECRET` anywhere). **Only production talks to Resend:** previews and
local dev send through a fake sender that plays out each email's delivery
by its address ([backend](backend/README.md#the-fake-sender)), and their
booking forms offer test addresses for it. A
build with one missing fails before it pushes or bundles anything, and names
it:

| Variable | Set on | Checked by |
| --- | --- | --- |
| `CONVEX_DEPLOY_KEY` (prod key / preview key) | Vercel, Production / Preview | `backend/scripts/vercelEnv.ts` |
| `BETTER_AUTH_SECRET`, `EMAIL_FROM` | Vercel, Production + Preview (copied to Convex by `configure:vercel`) | `backend/scripts/vercelEnv.ts` |
| `RESEND_API_KEY` | Vercel, **Production only** (copied to Convex by `configure:vercel`; a preview build never reads it and removes it from its Convex deployment) | `backend/scripts/vercelEnv.ts` |
| `PERSONAL_DATA_KEY` (`openssl rand -base64 32`; [never change it](backend/README.md#personal-data) once bookings exist) | Vercel, Production. Optional for Preview, which otherwise uses a public development key (copied to Convex by `configure:vercel`) | `backend/scripts/vercelEnv.ts` |
| `RESEND_WEBHOOK_SECRET` (the signing secret of the Resend webhook that points at production's backend; optional, without it delivery statuses stay "sent") | Vercel, Production only, written by `pnpm setup:resend-webhook` ([Delivery status](backend/README.md#delivery-status); copied to Convex by `configure:vercel`) | `backend/scripts/vercelEnv.ts` |
| `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | Vercel, Production + Preview | `web/src/lib/build-env.ts` |
| `CONVEX_LOG_STREAM_SECRET` (the Convex log stream's signing secret; optional: without it `/api/logs/convex` answers `503`) | Vercel, Production, written by `pnpm setup:log-stream` (Preview has a test value, to try the endpoint) | read at request time by `web/src/routes/api/logs/convex.ts` |
| `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_SITE_URL`, `VITE_HAS_DEMO_LOGIN` (`true` on previews, `false` on production) | written by `deploy:vercel` | `web/src/lib/build-env.ts` |
