# Projects

Each project owns its app code, hosting config, env files, and backend (if
any). Code shared by more than one project goes in `packages/`.

| Project | Workspaces |
| --- | --- |
| [Is Baby Out Yet?](isbabyoutyet/README.md) | `web/`, `backend/` (Convex), `email/` |
| [Sous Vide Guide](sous-vide-guide/README.md) | `web/` |
| [Strong by Sofie](strongbysofie/README.md) | `web/`, `backend/` (Convex), `email/` |

## Sentry

Each app uses one Sentry project named `personal-<directory>` in the `trpclabs`
org (`personal-isbabyoutyet`, `personal-sous-vide-guide`,
`personal-strongbysofie`), shared by the web
app and Convex. Web init and source-map upload live in
[`packages/sentry`](../packages/sentry/README.md). Convex reports uncaught
function errors through its dashboard integration, tagged `runtime: "convex"`.

## Vercel deploys

Each `web/vercel.json` sets `ignoreCommand` to
[`vercelIgnoreBuild.ts`](../packages/scripts/src/vercelIgnoreBuild.ts), which
skips the deploy unless a changed file is a build input. Build inputs are the
project, every workspace it depends on (read from `package.json`), and root
install files (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
`turbo.json`, `.nvmrc`, `.npmrc`). Docs, tests and agent config never count.
It diffs against the branch's last successful deploy, or the merge-base with
`main` on a first deploy, and builds whenever it cannot tell. Vercel's clone is
shallow and has no `origin`, so it fetches the base from the GitHub repo.

Vercel runs the step before install, with pnpm 9 on `PATH`. So the command
first installs `@workspace/scripts` (for Effect) with the `packageManager` pnpm
through `corepack`, then runs the script with `node`. A failed install or script
exits 1, which builds. The whole step takes about 3s with Vercel's build cache
and about 6s without it.

## Cloudflare deploys

Projects are moving from Vercel to Cloudflare Workers, one at a time. A moved
project is deployed with [Alchemy](https://alchemy.run). So far:
[Sous Vide Guide](sous-vide-guide/web/README.md#deploy) and
[Marvetta](marvetta/README.md).

**Layout:** one stack per project, in an `alchemy.run.ts` beside its
workspaces, so it can describe all of them:

```
projects/<name>/
  alchemy.run.ts    the stack
  package.json      Alchemy, and the workspaces the stack deploys
  web/  backend/  …
```

- Anchor paths to the file (`${import.meta.dirname}/web`), not to where the
  command runs.
- The stack's name, its stages and the names inside it (`Website`) are how
  Alchemy finds what is already deployed. Rename one and it makes a new Worker.
- A project with Convex keeps this one stack: it deploys `backend/` first and
  passes the deployment's URL to the build of `web/`. Follow
  [`alchemy-convex`](../packages/alchemy-convex/README.md): there, the line in
  `cloudflareProjects.ts` comes last.
  [Is Baby Out Yet?](isbabyoutyet/README.md#on-cloudflare) is the first.
- **Existing Convex deployments hold live data.** Read
  [how to keep production safe](../packages/alchemy-convex/README.md#keep-production-safe)
  first.

[`cloudflare.yml`](../.github/workflows/cloudflare.yml) deploys every project
listed in
[`cloudflareProjects.ts`](../packages/scripts/src/cloudflareProjects.ts). To add
one, give it an `alchemy.run.ts` and a line there, and deploy its `prod` stage
once by hand (previews need it). Its Sentry DSN goes in the repository variable
`<PROJECT_NAME>_SENTRY_DSN`.

- **Production** is the Worker named after the project, deployed from `main`.
- **Previews** are at `https://pr-<number>-<project>.kattcorp.workers.dev`,
  one per project a pull request changes. One comment lists them. Closing the
  pull request deletes them.
- **What deploys:** a project is deployed only when its build inputs differ from
  its last good deploy there. The inputs are its files, those of the workspaces
  it uses, and the third-party packages it resolves to
  ([`buildInputs.ts`](../packages/scripts/src/buildInputs.ts)). So a rebase, a
  docs change or another project's dependency redeploys nothing, and a change
  taken back removes the preview. In doubt, it deploys.
- **Where that is kept:** in the repository's
  [Deployments](https://github.com/KATTCORP/isbabyoutyet/deployments), one per
  deploy, with a hash of the inputs. A failed deploy never counts.
- **Secrets:** a project's own are named `<PROJECT>_PRODUCTION_…` and
  `<PROJECT>_PREVIEW_…`. Production's are in the GitHub environment
  `<project>-production`, which only `main` may use; previews' are repository
  secrets. The rules are at the top of the workflow. The Cloudflare token is shared
  with preview jobs and reaches every Worker, so **only people trusted with
  production may push branches**. Only Is Baby Out Yet? has
  any ([list](isbabyoutyet/README.md#on-cloudflare)).
- Forks and Dependabot get no secrets, so they get no previews. GitHub runs no
  workflow when a pull request with a merge conflict is closed: delete that
  preview by hand.

By hand, in the project's directory, with `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID` and, for production, `VITE_SENTRY_DSN` set:

```sh
CI=true SENTRY_RELEASE=$(git rev-parse HEAD) pnpm alchemy deploy --yes --stage prod
CI=true pnpm alchemy destroy --yes --stage pr-123
```

GitHub does not know of a deploy by hand. Afterwards, start the workflow by hand
too ("Run workflow"): it deploys `main` again whatever changed.

The token needs these rights: Workers Scripts Write, Workers Tail Read, Secrets
Store Write, Account Settings Read, Zone Read, Workers Routes Write and Cache
Purge.

**Domains are set up by hand,** in the Cloudflare dashboard, so that this token
needs no rights over DNS. Each project's README lists its own. Never add `domain`
or `routes` to an `alchemy.run.ts`: Alchemy would take the domains over, and this
token can't change DNS. What Alchemy isn't told about, it leaves alone.

**Before pushing an Alchemy upgrade,** check whether `STATE_STORE_VERSION`
changed (`src/StateStore/Api.ts` in `@alchemy.run/cloudflare`). If it did, the
pull request's preview job upgrades the shared state store, and `main` can't
deploy until the upgrade is merged. Merge it right away.

### Caching on Cloudflare

How a deploy never leaves old pages behind. Sous Vide Guide does all of this;
the numbers were measured on it.

- **HTML:** [Workers Cache](https://developers.cloudflare.com/workers/cache/)
  (`cache` in `alchemy.run.ts`) keeps pages at the edge per deployed version, so
  a deploy starts empty. Browsers always ask again. Never turn on
  `crossVersionCache` for pages.
- **`Vary` names every header a page depends on,** `Host` included when it
  matters: the host is not in the cache key. Everything that isn't a shared page
  says `no-store`, or Cloudflare keeps it anyway (a 404 for three minutes).
- **Hashed `/assets/*`** are `immutable`. A deploy only has its own, so an old
  page may ask for one that is gone: that 404 is `no-store`.
- **The half minute after a deploy:** Cloudflare then answers some requests with
  the old version and some with the new, and a third of the pages miss their own
  script. An inline script reloads such a page until it works
  ([`asset-recovery.ts`](sous-vide-guide/web/src/lib/asset-recovery.ts)): about
  1.5 s for most, 26 s at worst. A site with users should also keep every
  deploy's assets in KV or R2 and serve them from there when they are missing.
- **Data that changes between deploys** (the other two sites):
  `Vercel-Cache-Tag` becomes `Cache-Tag`, and `deleteByTag` in
  [`cdn-purge`](../packages/cdn-purge/README.md) becomes `cache.purge({ tags })`
  from `cloudflare:workers`, which reaches every location. What does not carry
  over: purges are limited to 5 a minute (25 at once) on any plan, so batch tags;
  a purge only covers the entrypoint that calls it; and Vercel's per-deployment
  cache maps to the default here, so every deploy renders each page anew.
- **Pages that differ for signed-in visitors:** `Vary: Cookie` would be safe but
  give every analytics cookie its own copy. Is Baby Out Yet? puts an uncached
  entrypoint before the cached one instead
  ([how](isbabyoutyet/web/README.md#caching-there)).

## Rules for every `projects/*/web`

**No effects or local state in feature code.** `src/components` and
`src/routes` must not use `useEffect` / `useLayoutEffect`, `useState` /
`useReducer` / `useActionState` / `useOptimistic`, or `useSyncExternalStore`.
Use these instead:

- URL state and nested routes for shareable UI (overlays, tabs, lightboxes)
- Queries, mutations, `useTransition`, and `useDeferredValue` for server data
  and pending UI
- Uncontrolled triggers (`PopoverTrigger`, `DialogTrigger`, `DrawerTrigger`)
  for ephemeral open/close

`src/lib` may hold an audited seam: a reusable `use-*` hook (or an explicitly
exempted file) that owns cleanup for an external system such as timers,
observers, or blob URLs. A seam must have a file comment naming that system,
tests when timing is non-trivial, `useEffectEvent` for callbacks, and no
`ref.current` access during render. It must not re-export the banned hooks.
`packages/ui` (vendored shadcn) is exempt.

**Browser support:** modern built-ins are fine. Every web app wires
[`@workspace/browser-support`](../packages/browser-support/README.md), which
lowers syntax to the browser floor and loads core-js polyfills only in older
browsers.

**Loaders:** a route's independent queries must prefetch in parallel. Follow
[`no-loader-waterfalls`](../.agents/skills/no-loader-waterfalls/SKILL.md).

**Lint:** web `src/` also bans `?:` optionals (use `T | undefined` or
`T | null` with a required key), overzealous destructuring, and literal UI
strings (use i18n).

**Tests:** export a presentational `…View` (marked `@internal`) that takes data
and handlers as props, and keep query/mutation wiring in the container. Render
routes under a real memory router instead of stubbing
`@tanstack/react-router`.
