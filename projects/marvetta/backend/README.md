# `@marvetta/backend`

Convex schema and functions for [Marvetta](../README.md): Better Auth
(email + password, invite-only coach sign-up, password reset by email) and
the coach's profile, plus the coming-soon page's waitlist. `AGENTS.md` and `CLAUDE.md` are symlinks to this file.
Studios and bookings arrive in milestone 2.

The layout copies [Is Baby Out Yet?'s backend](../../isbabyoutyet/backend/README.md)
on purpose, slimmed to what sign-up and sign-in need. A shared `packages/auth`
can come later, once both apps have settled what they share. For Convex APIs,
read `../../isbabyoutyet/backend/convex/_generated/ai/guidelines.md` and the
Convex skills in [`../../isbabyoutyet/backend/.agents/skills/`](../../isbabyoutyet/backend/.agents/skills/);
this backend doesn't install its own copy (`aiFiles` is off in `convex.json`).

| Path                                                                                                 | What                                                                                               |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`convex/auth.ts`](convex/auth.ts)                                                                   | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in |
| [`convex/coachInvite.ts`](convex/coachInvite.ts)                                                     | The invite-code check on `/sign-up/email`                                                          |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)       | Email port (log locally, Resend on Vercel) and the plain password-reset email                      |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts) | `profile.get`, and the `userProfiles` row (locale `en-GB` / `sv`, time zone) made on first auth    |
| [`convex/waitlist.ts`](convex/waitlist.ts), [`src/waitlist.ts`](src/waitlist.ts)                     | `waitlist.join` and its rules                                                                      |
| [`convex/seed.ts`](convex/seed.ts)                                                                   | `seed:seedDemoCoaches`: the realistic test coaches on local and preview backends                   |
| [`scripts/`](scripts/)                                                                               | Vercel build tasks (`deploy:vercel`, `configure:vercel`) and local env setup                       |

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
- `pnpm setup-dev` also seeds the test coaches (`seed:seedDemoCoaches`,
  listed in [the project README](../README.md#test-accounts)) through the
  same invite-gated sign-up. Run `pnpm seed` to add them to an older
  backend, or to reset their locale, time zone and email verification.
  New features add their own realistic seed data there; see
  [Seed data for every feature](../README.md#seed-data-for-every-feature).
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
  ([`vercelEnv.ts`](scripts/vercelEnv.ts)). On previews it then seeds the
  test coaches; production is never seeded. Is Baby Out Yet? also runs
  migrations here; add the migrations component and step with the first
  migration.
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
(`workspace/no-undocumented-optional`), as in Is Baby Out Yet?. Once
production has data, read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`.
