<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

`node_modules/convex/docs/index.md` lists every page.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

# `@isbabyoutyet/backend`

Convex schema, functions, migrations, and demo seed for
[Is Baby Out Yet?](../README.md). `AGENTS.md` and `CLAUDE.md` are symlinks to
this file, and `npx convex ai-files install` rewrites only the marked block
at the top. Convex skills live in `.agents/skills/`, next to this project, so
refreshing them overwrites the right tree.

## Sentry

Production reports to the `personal-isbabyoutyet` Sentry project, the web
app's ([where each kind goes](../web/README.md#sentry)):

- **Failures:** Convex's Sentry exception integration reports every
  function that throws, tagged `runtime: convex` (per deployment, Convex
  Pro plan).
- **Log lines:** a webhook log stream (also Pro) posts every `console`
  line (`Sent notifications: …`, `Failed to send notification: …`) to the
  site's `/api/logs/convex`, which checks Convex's signature, cuts out
  email addresses and push endpoints, and sends them to Sentry Logs.
  Previews keep theirs in the Convex dashboard.

Both are set up in the Convex dashboard, under the production deployment's
Integrations: Sentry with the web app's `VITE_SENTRY_DSN` and the tag `runtime:
convex`, and a JSON webhook to `https://isbabyoutyet.com/api/logs/convex`. Convex
makes the webhook's secret. Give it to the web app as `CONVEX_LOG_STREAM_SECRET`
([where](../README.md#deploy)) and deploy.

## Schema changes

Before editing `schema.ts` or `migrations.ts` on a deployed app, read
[`convex-schema-migration`](.agents/skills/convex-schema-migration/SKILL.md).

`v.optional()` is allowed only as a migration transient
(`workspace/no-undocumented-optional`): mark it with a JSDoc `@todo`, backfill,
then require the key. The permanent exception is sparse-patch RPCs named
`update` / `patch*` that take `{ id, patch }`, where every `patch` field is
`v.optional()` and an omitted key means unchanged.

## Admins

Platform staff are users whose `userProfiles.isAdmin` is `true`. Nothing in
the app grants it: set it on the profile row in the Convex dashboard. The demo
seed makes `test@example.com` an admin. `requireAdmin`
([`adminAccess.ts`](convex/adminAccess.ts)) gates the admin dashboard and
the **New baby alerts** switch in dashboard settings. Each device an admin
turns on gets a push for every baby page created through `baby.create`
([`adminPushSubscriptions.ts`](convex/adminPushSubscriptions.ts)). Seeded and
homepage-demo babies don't trigger it. The alert links to `/baby/{babyId}`,
which redirects to the current public ID, so it survives renames and slug
transfers. Deleting the page (`baby.remove`) sends a dismiss push that closes
the alert. Admin status is checked again at send time, so a demoted admin's
devices stop receiving alerts.

## Demo seed

`seed:seedDemoData` creates the [demo logins](../README.md#demo-logins) and
their babies. `homepageDemo:refresh` creates one public demo baby per locale,
linked from the homepage. The source of truth is
[`src/seedCredentials.ts`](src/seedCredentials.ts).

- Demo babies have `demo: true`. Resetting deletes only their feed documents,
  never storage objects, because storage IDs may be shared with real data.
- Locally, `setup-dev` seeds the demo logins. `pnpm dev` seeds the homepage
  demo (text, then photos) through
  [`convex dev --start`](https://docs.convex.dev/cli/reference/dev) once the
  first push lands, so uploads reach a backend that stays up. Once the demo
  is complete, later runs only check for it. A failed seed only prints a
  warning. Retry with `pnpm seed:homepage` while `pnpm dev` runs.
- Every deploy runs [`scripts/afterPush.ts`](scripts/afterPush.ts) between the push
  and the web app: migrations, the demo logins on previews, and the homepage
  demo (text and photos) on production and previews alike. A complete demo is
  left alone; a failed photo upload only warns, and the next deploy retries it.
  The photos come from Git LFS, only when they are needed.
- Each pull request keeps one preview backend and its data until it is closed.
  Every deploy re-runs the demo-login seed, which tops up what's missing and
  resets the empty user's first-run tour. If the stored documents don't match a
  new schema, the deploy fails: migrate them, or
  [destroy the preview](../../README.md#cloudflare-deploys) and deploy again.
- `crons.ts` resets each locale's homepage baby daily, unless it received real
  visitor encouragement in the previous hour.

PRs that touch seeded data should link each seeded baby on the preview.
