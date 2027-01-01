# Is Baby Out Yet?

Parents share a public page so friends and family can follow a baby's journey
and send encouragement. Live at [isbabyoutyet.com](https://isbabyoutyet.com).

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@isbabyoutyet/web` | TanStack Start app: routes, overlays, i18n, caching |
| [`backend/`](backend/README.md) | `@isbabyoutyet/backend` | Convex schema and functions, migrations, demo seed |
| `email/` | `@isbabyoutyet/email` | React Email templates, compiled into the backend send path |
| [`alchemy.run.ts`](alchemy.run.ts) | `@isbabyoutyet/stack` | How it is all [deployed](#deploy) |

From the repo root: `pnpm dev-isbaby` runs every workspace here, `pnpm
dev-convex` runs only the backend, and `pnpm email` runs the email preview.

The web app owns its Vite env files. The backend owns its Convex deployment and
that deployment's env vars. Other products get their own env and deployments;
they do not reuse these variables under a prefix.

## Demo logins

Local and preview backends seed these (password `password`):

- `test@example.com`: babies in every status
- `test+newuser@example.com`: empty dashboard and first-run tour
- `test+coparent@example.com`: co-parent on Milo (`/baby/baby-born`)

`pnpm --filter @isbabyoutyet/backend seed` re-seeds (idempotent).
`pnpm reset-dev` wipes the local anonymous Convex DB.

## Deploy

[GitHub deploys it](../README.md#cloudflare-deploys) to Cloudflare Workers, Convex
included, as [`alchemy.run.ts`](alchemy.run.ts) says. How such a stack works, and how it keeps live data safe:
[`alchemy-convex`](../../packages/alchemy-convex/README.md).

- **`prod`** pushes to the live Convex deployment, migrates, checks the homepage
  demo, then deploys the Worker `isbabyoutyet`.
- **Any other stage** gets its own Convex preview, seeded with the
  [demo logins](#demo-logins), at `https://<stage>-isbabyoutyet.kattcorp.workers.dev`.
  It needs none of our secrets: its own are random, and it logs every email
  instead of sending it.
- **Production's Convex variables are set by hand** in Convex. Alchemy neither
  writes nor deletes them: `BETTER_AUTH_SECRET`, `EMAIL_FROM`, `RESEND_API_KEY`,
  `SITE_URL`, the three `VAPID_…`, `WEB_BACKEND_SECRET`, and `VERCEL_ENV`, which
  must stay `production`: without it no email is sent.

| Name | `prod` | Previews |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | as for [every project](../README.md#cloudflare-deploys) | the same |
| `CONVEX_ACCESS_TOKEN` | a token of production's Convex team | a token of another team |
| `CONVEX_PRODUCTION_PROJECT_ID` | the live project's number | |
| `CONVEX_PREVIEW_PROJECT_ID` | | the number of an empty project in that team |
| `ALCHEMY_STATE_PASSPHRASE` | `openssl rand -hex 32` | another one |
| `WEB_BACKEND_SECRET` | the value Convex has | |
| `CONVEX_LOG_STREAM_SECRET` | the one Convex shows for its log stream | |
| `VITE_SENTRY_DSN` | the site's | optional |

On GitHub these are:

| Where | Secrets | Variables |
| --- | --- | --- |
| Environment `isbabyoutyet-production`, open to the branch `main` only | `ISBABYOUTYET_PRODUCTION_CONVEX_ACCESS_TOKEN`, `ISBABYOUTYET_PRODUCTION_STATE_PASSPHRASE`, `ISBABYOUTYET_PRODUCTION_WEB_BACKEND_SECRET`, `ISBABYOUTYET_PRODUCTION_CONVEX_LOG_STREAM_SECRET` | `ISBABYOUTYET_PRODUCTION_CONVEX_PROJECT_ID` |
| Repository | `ISBABYOUTYET_PREVIEW_CONVEX_ACCESS_TOKEN`, `ISBABYOUTYET_PREVIEW_STATE_PASSPHRASE` | `ISBABYOUTYET_PREVIEW_CONVEX_PROJECT_ID`, `ISBABYOUTYET_SENTRY_DSN` |

Limit the environment to `main` **before** putting a secret in it.

**Whoever can push a branch can get at production.** The environment keeps
production's Convex token and passphrase from pull requests. But preview jobs run a
pull request's code with the Cloudflare token all projects share. With that, the
code could upload its own version of production's Worker, read the Worker's secrets
(`WEB_BACKEND_SECRET`, `CONVEX_LOG_STREAM_SECRET`) and see what visitors send, their
sessions included. So only people trusted with production may push branches here.

Keep both passphrases in the password manager: without it Alchemy can't read its
own state.

The Cloudflare account must stay on Workers Paid: the Worker is over the free plan's
3 MB, and a baby's share image takes up to 2.5 s of CPU.

### Domain

`isbabyoutyet.com` is a custom domain of the Worker, set up by hand
([never in `alchemy.run.ts`](../README.md#cloudflare-deploys)). On its zone:

- **HTTPS:** Always Use HTTPS and HSTS are on (SSL/TLS, Edge Certificates), without
  subdomains and without preload. Workers do neither by themselves.
- **`www`** is `AAAA` `100::`, proxied, so that a redirect rule sees it and sends it
  to the domain without `www`.
- **`socket` and `actions`** belong to Convex. They and the email records must stay
  "DNS only".

To check: `curl -I` of `http://isbabyoutyet.com` and `https://www.isbabyoutyet.com`
redirect to `https://isbabyoutyet.com`, which sends `strict-transport-security`.

## Domain language

Use these terms in code, tests, and copy. Avoid the alternatives listed.

- **Baby page:** the shareable page tracking one baby from due date through
  birth. _Avoid:_ listing, profile, event.
- **Owner:** created the baby page. Only the owner can delete it (until the
  baby is born) or manage co-parents. _Avoid:_ creator, primary parent.
- **Co-parent:** authorized by the owner to post updates, change settings, and
  moderate encouragements, but not to delete the page or manage co-parents.
  _Avoid:_ administrator, collaborator, member.
- **Update:** a message and/or photo posted to the feed, optionally marking a
  milestone. _Avoid:_ post (as a noun), status update.
- **Milestone:** labour started, gone to hospital, or born, marked on an
  update.
- **Status:** the baby page's current stage, inferred from the latest marked
  milestones and never stored separately. _Avoid:_ state.
- **Encouragement:** a message a visitor leaves on a baby page. _Avoid:_
  comment, well-wish.
- **Soft delete:** marking a record deleted but recoverable. This is the
  default; hard deletes are not. _Avoid:_ archive.
- **Public ID:** the `/baby/{publicId}` slug. Previous slugs are kept so old
  links redirect, and staff transfers record who, when, and why. A deleted
  page keeps its slugs on record but releases them, so new pages can reuse
  them. _Avoid:_ handle, vanity URL.
