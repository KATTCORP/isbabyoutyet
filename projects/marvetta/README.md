# Marvetta

Booking pages for independent coaches: a coach launches a branded studio page
in minutes, and their clients book classes, courses and personal training and
pay with Swish or card in under 30 seconds. Operated by KATTCORP AB
([hello@marvetta.com](mailto:hello@marvetta.com)).

For now [marvetta.com](https://marvetta.com) is a coming-soon page with a
waitlist, behind a **launch gate**: every other page answers 404 unless the
browser has early access (see below).

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@marvetta/web` | TanStack Start app: coming-soon page, waitlist form, launch gate, `/early-access`, Vercel deploy |
| [`backend/`](backend/README.md) | `@marvetta/backend` | Convex: the `waitlist` table |

Run `pnpm dev-marvetta` from the repo root to start both: the web app at
[localhost:3003](http://localhost:3003) and a local Convex backend on ports
3220/3221. The first run sets both up.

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

## Deploy (Vercel)

The app has its own Vercel project, `marvetta`, with Root Directory
`projects/marvetta/web`. Each build deploys the Convex backend first, then
builds the web app against it; see
[the backend README](backend/README.md#deploy-vercel). In the dashboard, turn
on "include source files outside Root Directory" and leave the output
directory empty.

The project needs `CONVEX_DEPLOY_KEY` (a production deploy key for
Production, a preview deploy key for Preview), plus `COACH_INVITE_CODE` and
`BETTER_AUTH_SECRET` for early access. To report errors, set
`VITE_SENTRY_DSN` (Sentry project `personal-marvetta`) and
`SENTRY_AUTH_TOKEN` so production builds upload source maps. See
[`packages/sentry`](../../packages/sentry/README.md).
