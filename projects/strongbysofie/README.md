# Strong by Sofie

Sofie's muay thai-based mammaträning and tjejträning in Malmö: one page
that presents her courses and takes bookings paid with Swish. Live at
[strongbysofie.katt.dev](https://strongbysofie.katt.dev) until
strongbysofie.se is pointed at it. A light, single-coach cousin of
[Marvetta](../marvetta/README.md).

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@strongbysofie/web` | TanStack Start app: the page, i18n (`sv` base, `en`), Vercel deploy |
| [`backend/`](backend/README.md) | `@strongbysofie/backend` | Convex: auth, admins, courses; bookings and the Swish integration (coming); deploy scripts |

From the repo root, `pnpm dev-sofie` runs both: the site on
[localhost:3004](http://localhost:3004) and an anonymous local Convex backend
on ports 3230/3231.

## Domain language

- **Course:** a round of training (about six weeks) on one or more weekdays,
  e.g. mammaträning on Tuesdays and Thursdays. Courses live in Convex and
  admins edit them at `/admin`; a draft is never shown publicly. _Avoid:_
  class, event.
- **Session day:** one weekday a course meets. A participant books one or
  more of them, and the price follows how many.
- **Booking:** one participant's paid place on a course. _Avoid:_ order,
  registration.
- **Admin:** an account whose `userProfiles.isAdmin` is set by hand (see
  [the backend README](backend/README.md#admins)). Admins sign in at
  `/auth/login` and manage courses at `/admin`.

## Deploy

Vercel project `strongbysofie`, Root Directory
`projects/strongbysofie/web` with files outside it included, functions in
`dub1`, domain `strongbysofie.katt.dev`. Convex project `strongbysofie`,
production in `eu-west-1`. Sentry project
`personal-strongbysofie`.

[`web/vercel.json`](web/vercel.json) runs the same Turbo pipeline as Is Baby
Out Yet?: `deploy:vercel` pushes Convex and writes the web build's env, then
`build:vercel` and `configure:vercel` run side by side. Previews get a Convex
preview deployment per branch.

**Every variable is required.** A build with one missing fails before it
pushes or bundles anything, and names it:

| Variable | Set on | Checked by |
| --- | --- | --- |
| `CONVEX_DEPLOY_KEY` (prod key / preview key) | Vercel, Production / Preview | `backend/scripts/vercelEnv.ts` |
| `BETTER_AUTH_SECRET`, `EMAIL_FROM`, `RESEND_API_KEY` | Vercel, Production + Preview (copied to Convex by `configure:vercel`) | `backend/scripts/vercelEnv.ts` |
| `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN` | Vercel, Production + Preview | `web/src/lib/build-env.ts` |
| `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_SITE_URL` | written by `deploy:vercel` | `web/src/lib/build-env.ts` |
