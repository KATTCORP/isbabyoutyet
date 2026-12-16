# `@strongbysofie/backend`

Convex backend for [Strong by Sofie](../README.md): Better Auth (email +
password, password reset by email), user profiles with an admin flag, and the
courses the site shows. Bookings and the Swish integration come next.

The auth layout is ported from [Marvetta](../../marvetta/README.md), which
copied it from [Is Baby Out Yet?](../../isbabyoutyet/backend/README.md).
Before writing Convex code, read
`../../isbabyoutyet/backend/convex/_generated/ai/guidelines.md` (this backend
doesn't install its own copy; `aiFiles` is off in `convex.json`).

| Path                                                                                                 | What                                                                                                                   |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [`convex/auth.ts`](convex/auth.ts)                                                                   | Better Auth: email + password, reset email, rate limits, profile bootstrap after sign-up / sign-in                     |
| [`convex/emailSender.ts`](convex/emailSender.ts), [`convex/authEmail.ts`](convex/authEmail.ts)       | Email port (log locally, Resend on Vercel) and the password-reset email in `sv` / `en`                                 |
| [`convex/profile.ts`](convex/profile.ts), [`convex/profileBootstrap.ts`](convex/profileBootstrap.ts) | `profile.get` (with `isAdmin`), and the `userProfiles` row made on first auth                                          |
| [`convex/adminAccess.ts`](convex/adminAccess.ts), [`convex/admins.ts`](convex/admins.ts)             | `requireAdmin` / `isAdminCaller`, and `admins:setAdmin` for the CLI                                                    |
| [`convex/courses.ts`](convex/courses.ts)                                                             | `courses.listPublic`, `courses.getPublicBySlug` and the admin course functions                                         |
| [`convex/seed.ts`](convex/seed.ts), [`src/seedCredentials.ts`](src/seedCredentials.ts)               | `seed:seedPlaceholderCourses`, `seed:seedDemoAdmin` and the demo admin's login (`DEMO_ADMIN`), local and previews only |
| [`src/courses.ts`](src/courses.ts), [`src/courseRules.ts`](src/courseRules.ts)                       | The public course contract (`PublicCourse`, placeholders) and the rules a course must follow, shared with the web app  |
| [`scripts/`](scripts/)                                                                               | Vercel build tasks (`deploy:vercel`, `configure:vercel`) and local env setup                                           |

## Courses

Courses live in the `courses` table: everything in `PublicCourse` except its
id (the row's `_id`), plus `status` (`draft`, `open`, `full`, `closed`),
`updatedAt` and `deletedAt`. Sessions and prices are small arrays on the row.
Deleting is soft: `courses.remove` sets `deletedAt`, and every list skips the
row (bookings will point at it).

- `courses.listPublic` (no sign-in): live courses that aren't drafts, as
  `PublicCourse`, earliest start first, prices cheapest first.
- `courses.getPublicBySlug({ slug })` (no sign-in): the same shape for one
  course, `null` for drafts, deleted courses and unknown slugs. The web
  app's `/calendar/<slug>.ics` reads it.
- Admin reads `courses.listAll` (drafts included) and `courses.get` answer
  `null` to anyone who isn't an admin, so the web app's `/admin` loaders
  never throw for a visitor the layout turns away.
- Admin writes `courses.create`, `courses.update` (`{ id, patch }`, an
  omitted key stays as it is) and `courses.remove` throw `Not authenticated`
  / `Not authorized` for anyone else. A course that breaks a rule
  ([`courseRules.ts`](src/courseRules.ts): slug format and uniqueness among
  live courses, both languages' texts, a real start date, at least one
  session with `HH:MM` times, at least one price, …) is rejected with a
  `ConvexError` `{ code: "COURSE_REJECTED", problems }`, which the admin form
  shows as messages.

**Seed.** `seed:seedPlaceholderCourses` inserts `PLACEHOLDER_COURSES` when the
table has no rows at all (deleted ones count), so it is safe to run on every
deploy. `pnpm setup-dev` runs it locally (or `pnpm seed`), and
`configureVercel.ts` runs it on previews. Production is never seeded.

## Admins

Admins are users whose `userProfiles.isAdmin` is `true`. Sign-up creates the
profile with `false`, and nothing in the app grants it. To make someone an
admin, have them sign up (or sign in) once at `/auth/signup`, then either:

- in the Convex dashboard, open the deployment's `userProfiles` table and set
  `isAdmin` to `true` on their row (find it by `userId`, the Better Auth user
  id), or
- run the internal mutation from this directory:
  `pnpm exec convex run admins:setAdmin '{"email":"sofie@example.com","isAdmin":true}'`
  (add `--prod`, or `--preview-name <branch>`, for a deployed backend; locally
  prefix `CONVEX_AGENT_MODE=anonymous`).

### Demo admin

Local and preview backends also have a demo admin, `DEMO_ADMIN` in
[`seedCredentials.ts`](src/seedCredentials.ts): `test@example.com` /
`password`. `seed:seedDemoAdmin` signs it up through Better Auth if the email
is free, makes its profile if it has none and sets `isAdmin`, so it is safe
to run again (a changed password is kept). `pnpm setup-dev` and `pnpm seed`
run it locally (`pnpm seed:demo-admin` alone), and `configureVercel.ts` runs
it on previews only. Production never gets it. The web login form fills it
in where `VITE_HAS_DEMO_LOGIN` is `true` (see [Deploy](#deploy-vercel)).

`requireAdmin` ([`adminAccess.ts`](convex/adminAccess.ts)) gates every admin
mutation. Sign-up is open but nothing public links to it; participants may
get accounts later.

## Local development

`pnpm dev` (or `pnpm dev-sofie` from the repo root, which also starts the web
app) runs an anonymous local Convex backend on ports **3230** (API) and
**3231** (HTTP actions). State lives in `.convex/` here. The first run calls
`pnpm setup-dev`, which provisions the backend, sets the local env
([`ensureLocalEnv.ts`](scripts/ensureLocalEnv.ts), placeholders in
[`localDevEnv.ts`](src/localDevEnv.ts)) and seeds the placeholder courses
and the [demo admin](#demo-admin) (`pnpm seed` runs both again); every later
`pnpm dev` fills in anything missing from the env.

- Local backends never send email. The password-reset email is logged in the
  `pnpm dev` output (`email.skipped_local_delivery`), with the reset link on
  its own line.
- `pnpm reset-dev` deletes the local backend's data.

## Deploy (Vercel)

There is no separate deploy: the web app's Vercel build deploys this backend
(see the project [Deploy](../README.md#deploy) section).

- [`deployVercel.ts`](scripts/deployVercel.ts) pushes the functions
  (production, or the branch's preview backend with `--preview-name
  <branch>`, recreated only when the new schema rejects stored documents) and
  writes the web build's `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`,
  `VITE_SITE_URL` and `VITE_HAS_DEMO_LOGIN` (`true` on a preview, `false` on
  production and in the merge queue).
- [`configureVercel.ts`](scripts/configureVercel.ts) sets the deployment's env
  in one `convex env set` over stdin: `BETTER_AUTH_SECRET`, `EMAIL_FROM`,
  `RESEND_API_KEY` from the Vercel project, plus `SITE_URL` and `VERCEL_ENV`
  from the deployment. On previews it then empties the demo data
  ([`demoReset.ts`](convex/demoReset.ts): every table but the accounts, and
  never on production) and seeds the placeholder courses and the
  [demo admin](#demo-admin) again, so each push shows the seed its own code
  has, not what an earlier push or a visitor left behind.
- Every variable in [`vercelEnv.ts`](scripts/vercelEnv.ts) is required: a
  missing one fails `deploy:vercel` before anything is pushed.
- Preview backends send real email through Resend, with `[Preview]` in the
  subject and sender name.
- Env vars the deployment reads are declared in `convex/convex.config.ts` and
  validated by `src/env.ts`.

## Schema changes

`v.optional()` is allowed only as a migration transient
(`workspace/no-undocumented-optional`), as in Is Baby Out Yet?. The permanent
exception is sparse-patch RPCs named `update` / `patch*` that take
`{ id, patch }` (`courses.update`). Once production has data, read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`.
