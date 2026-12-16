# `@marvetta/backend`

Convex schema and functions for [Marvetta](../README.md). `AGENTS.md` and
`CLAUDE.md` are symlinks to this file. For now it holds only the coming-soon
page's waitlist. For Convex APIs, read
`../../isbabyoutyet/backend/convex/_generated/ai/guidelines.md` and the
Convex skills in [`../../isbabyoutyet/backend/.agents/skills/`](../../isbabyoutyet/backend/.agents/skills/);
this backend doesn't install its own copy (`aiFiles` is off in `convex.json`).

| Path                                                                             | What                                    |
| -------------------------------------------------------------------------------- | --------------------------------------- |
| [`convex/waitlist.ts`](convex/waitlist.ts), [`src/waitlist.ts`](src/waitlist.ts) | `waitlist.join` and its rules           |
| [`scripts/`](scripts/)                                                           | The Vercel build task (`deploy:vercel`) |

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
State lives in `.convex/` here. `pnpm reset-dev` deletes the local backend's
data.

## Deploy (Vercel)

There is no separate deploy: the web app's Vercel build
(`turbo run build:vercel`, see `web/vercel.json`) runs
[`deployVercel.ts`](scripts/deployVercel.ts) first. It pushes the functions
(production, or the branch's preview backend with `--preview-name <branch>`,
recreated only when the new schema rejects stored documents) and writes the
web build's `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_SITE_URL` and
`VITE_HAS_DEMO_LOGIN` to `web/.env.production.local`. Production uses its
`.convex.cloud` URL. GitHub merge-queue builds skip Convex and build the web
app against a placeholder URL. The Vercel project needs `CONVEX_DEPLOY_KEY`.

## Schema changes

`v.optional()` is allowed only as a migration transient
(`workspace/no-undocumented-optional`), as in Is Baby Out Yet?. Once
production has data, read
[`convex-schema-migration`](../../isbabyoutyet/backend/.agents/skills/convex-schema-migration/SKILL.md)
before changing `schema.ts`.
