# Marvetta

Booking pages for independent coaches: a coach launches a branded studio page
in minutes, and their clients book classes, courses and personal training and
pay with Swish or card in under 30 seconds. Operated by KATTCORP AB
([hello@marvetta.com](mailto:hello@marvetta.com)).

For now [marvetta.com](https://marvetta.com) is a coming-soon page with a
waitlist, behind a **launch gate**: every other page answers 404 unless the
browser has early access (see below). Coaches sign up with an invite code,
sign in, and land on a stub studio page; studios and bookings come next.

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@marvetta/web` | TanStack Start app: coming-soon page and waitlist, launch gate, `/early-access`, auth pages, `/studio`, Vercel deploy |
| [`backend/`](backend/README.md) | `@marvetta/backend` | Convex: Better Auth, invite-only coach sign-up, profiles, the waitlist |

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

## Test accounts

Local backends and Vercel previews have these coaches, never production. The
login page (in `vite dev` and on previews) has a **Test account** dropdown
that signs in as the one you pick. They live in
[`backend/src/seedCredentials.ts`](backend/src/seedCredentials.ts); keep this
table in sync. Every password is `password`.

| Coach | Email | Covers |
| --- | --- | --- |
| Elin Andersson | `elin.andersson@example.com` | Swedish (`sv`), Europe/Stockholm, verified email |
| Hannah Price | `hannah.price@example.com` | English (`en-GB`), Europe/London, unverified email (a fresh sign-up) |
| Åsa Lindqvist-Öberg | `asa.lindqvist-oberg@example.com` | English with a Stockholm time zone, verified email, a long name with Swedish letters |

`@example.com` can never receive mail, so a password reset for a test coach
is logged instead of sent: in the `pnpm dev` output locally, and in the
preview deployment's Convex logs (`email.skipped_reserved_address`) on
Vercel, with the reset link in the text.

A backend set up before the seed existed doesn't have them yet: run
`pnpm seed` in `backend/` while `pnpm dev` runs.

### Seed data for every feature

Every feature ships with realistic seed data in
[`backend/convex/seed.ts`](backend/convex/seed.ts), so a fresh local backend
or preview can show all of it without anyone clicking through sign-up
first. Seed each state the UI can show (empty and full, both languages,
edge cases like long names or a fully booked class), with names, prices and
times that look like a real Swedish coaching studio rather than "Test 1".
Seed through the app's own functions where they exist, keep the seed
idempotent (it runs on every preview deploy), and never run it on
production. Add new test accounts to the table above.

## Domain language

- **Coach:** an independent trainer who runs a studio on Marvetta. Coaches
  are the only accounts for now, and sign up by invite. _Avoid:_ user,
  instructor, admin.
- **Invite code:** the code a coach enters to sign up
  (`COACH_INVITE_CODE`). _Avoid:_ access code, password.
- **Studio:** a coach's branded booking page (milestone 2). _Avoid:_ shop,
  profile.

## Deploy (Vercel)

The launch gate reads `COACH_INVITE_CODE` and `BETTER_AUTH_SECRET` from the
web server's environment too, for `/early-access`.

The app has its own Vercel project, `marvetta`, with Root Directory
`projects/marvetta/web`. Each build deploys the Convex backend first, then
builds the web app against it; see [the web README](web/README.md#deploy-vercel)
and [the backend README](backend/README.md#deploy-vercel) for the task graph,
the env vars the project needs, and the per-deployment Sentry step in the
Convex dashboard.
