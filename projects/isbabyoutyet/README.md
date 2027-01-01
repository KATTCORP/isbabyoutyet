# Is Baby Out Yet?

Parents share a public page so friends and family can follow a baby's journey
and send encouragement. Live at [isbabyoutyet.com](https://isbabyoutyet.com).

| Path | Package | Role |
| --- | --- | --- |
| [`web/`](web/README.md) | `@isbabyoutyet/web` | TanStack Start app: routes, overlays, i18n, Vercel deploy |
| [`backend/`](backend/README.md) | `@isbabyoutyet/backend` | Convex schema and functions, migrations, demo seed |
| `email/` | `@isbabyoutyet/email` | React Email templates, compiled into the backend send path |
| [`alchemy.run.ts`](alchemy.run.ts) | `@isbabyoutyet/stack` | All of it [on Cloudflare](#on-cloudflare), next to the Vercel deploy that is live |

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

## On Cloudflare

Vercel serves the site. [`alchemy.run.ts`](alchemy.run.ts) also deploys it to
Cloudflare Workers, Convex included, from
[GitHub](../README.md#cloudflare-deploys). How such a stack works, and how it keeps live data safe:
[`alchemy-convex`](../../packages/alchemy-convex/README.md).

- **`prod`** pushes to the live Convex deployment, migrates, checks the homepage
  demo, then deploys the Worker `isbabyoutyet`.
- **Any other stage** gets its own Convex preview, seeded with the
  [demo logins](#demo-logins), at `https://<stage>-isbabyoutyet.kattcorp.workers.dev`.
  It needs none of our secrets: its own are random, and it logs every email
  instead of sending it.
- **Production's Convex variables stay in Convex.** Alchemy neither writes nor
  deletes them.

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

### Going live

Until step 9, visitors only see Vercel, and each step can wait for days. **Owner**
steps need our accounts, and work from a phone. **Agent** steps need this
repository and the table's values in a file per column, never in a chat.

The Cloudflare account must stay on Workers Paid: the Worker is over the free plan's
3 MB, and a baby's share image takes up to 2.5 s of CPU.

1. **Rehearse** (agent), on a throwaway Convex project
   ([how](../../packages/alchemy-convex/README.md#move-a-project-over), step 2).
   In the copy, change the stack's name, `PRODUCTION_WORKER`,
   `PRODUCTION_DEPLOYMENT`, `siteUrl` and both custom Convex domains, or it will
   talk to the live site. Done on 2026-12-29; again if the stack changes much.
2. **Back up** (owner): in Convex, the production deployment with its files, and a
   copy of its variables in the password manager. _Check:_ the backup says it is
   complete.
3. **Set `WEB_BACKEND_SECRET`** (owner), in this order: on Vercel, for Production
   only; redeploy there; as soon as that is live, the same value in Convex. In
   between, cache purges fail, and Convex repeats them. _Check:_ post an
   update; two minutes later, Convex's log has no new failure of
   `cacheInvalidation:purge`.
4. **Read the plan** (agent), in `projects/isbabyoutyet`:
   `CI=true pnpm alchemy plan --stage prod --env-file <file>`. First compare
   `CONVEX_PRODUCTION_PROJECT_ID` with Convex's dashboard: it is the project that
   holds `festive-frog-654`. _Check:_ `Backend` says _adopted_, and nothing says
   _replace_ or _delete_. (Later plans do replace `MigrateKey`, and only that.)
5. **Deploy by hand** (agent), from the commit of `main` that Vercel serves, as this
   pushes to the live backend: `CI=true SENTRY_RELEASE=$(git rev-parse HEAD) pnpm
   alchemy deploy --yes --stage prod --env-file <file>`. _Check:_ Convex's variables
   are unchanged and the live site works. After a minute,
   `isbabyoutyet.kattcorp.workers.dev` shows the homepage, a baby page and a share
   image, and `cf-cache-status: HIT` the second time. Signing in can't work there,
   and its pages get old, since sign-in and purges go to `SITE_URL`. Don't share it.
6. **Try a preview** (agent): `deploy --yes --stage pr-0` with the previews' file.
   _Check:_ sign in, post an update with a photo, and see it in a private window.
   Then `destroy --yes --stage pr-0`.
7. **Let GitHub deploy it** (owner): set the secrets above, then merge the pull
   request that adds the project to `cloudflareProjects.ts`. From then on `main`
   deploys production by itself. _Check:_ the `cloudflare` workflow on `main` is
   green, and Convex's variables are unchanged.
8. **Move the DNS** (owner) from Vercel to Cloudflare, with Vercel still serving.
   - In Cloudflare, add the zone `isbabyoutyet.com` with every record "DNS only". For
     the domain and `www`, use the values Vercel's Domains page gives for external
     DNS, not what `dig` says: those addresses rotate. Copy the rest from Vercel's
     DNS page: `CNAME` `socket` and `actions`, each with its `TXT`
     `_convex_domains.…`; `MX` and `TXT` `send`, `TXT` `resend._domainkey` (email);
     `TXT` and `CAA` of the domain itself.
   - Under SSL/TLS, Edge Certificates, turn on **Always Use HTTPS** and **HSTS**, as
     Vercel does today: max-age two years (63072000) or the longest offered, without
     subdomains and without preload.
   - _Check_ (agent): `dig @<cloudflare nameserver>` gives every record.
   - Change the nameservers at the registrar and wait two days. _Check:_ the site,
     the app's live updates and a password email work, and `dig NS` says Cloudflare.
9. **Switch** (owner), once the zone's edge certificate says _Active_ and the Worker
   runs the newest `main`.
   - Replace the domain's record with the Worker's custom domain `isbabyoutyet.com`
     (Worker, Settings, Domains). Leave `socket` and `actions` "DNS only".
   - `www`: a redirect rule only sees proxied traffic. Add the rule
     `www.isbabyoutyet.com/*` to `https://isbabyoutyet.com/${1}`, then replace the
     record of `www` with `AAAA` `100::`, proxied.
   - **Leave the domain on the Vercel project.** Every Vercel deploy sets Convex's
     `SITE_URL` from it. _Check_ after the next one: it is still
     `https://isbabyoutyet.com`.
   - _Check_ (agent): `curl -I` says `server: cloudflare` with
     `strict-transport-security`, `http://` redirects to `https://`, and
     `https://www.isbabyoutyet.com/baby/x` to the same page without `www`.
   - **Deploy the Worker once more** (GitHub, Actions, `cloudflare`, Run workflow), **but not at once:** when the old record's TTL has
     passed and the Worker's log shows a `POST /api/cache/purge` with `200` after an
     update. Until then Convex may purge Vercel instead, and Cloudflare keeps the
     old pages. A deploy empties its cache.
10. **Check the live site** (owner): sign in, post an update and see it in a private
    window, a push notification, a password email, and new lines from Convex in
    Sentry. The log stream keeps its address.

**While both hosts deploy,** both push to the same backend, usually the same commit.
But a slow build can put an older commit back. After merges that change `backend/`,
wait for both; if the build of an older commit finished last, deploy again. Only
Vercel writes Convex's variables, so change those on Vercel.

**To go back** (owner): remove the Worker's custom domain, put Vercel's records back
for the domain and `www`, and redeploy on Vercel, whose cached pages got no purges
meanwhile. Vercel's certificate ends on 2027-02-08 and probably can't renew while
the domain points elsewhere: after that, visitors see a certificate error until
Vercel has made a new one. Convex and its data were never moved.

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
