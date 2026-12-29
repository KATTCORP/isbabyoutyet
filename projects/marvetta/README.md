# Marvetta

A placeholder. [marvetta.com](https://marvetta.com) serves the static
[`web/public/index.html`](web/public/index.html) from Cloudflare, as static files
without a script ([`alchemy.run.ts`](alchemy.run.ts)): no build, no Convex.
[Pushes and pull requests deploy it](../README.md#cloudflare-deploys).

Set up by hand in Cloudflare
([never in `alchemy.run.ts`](../README.md#cloudflare-deploys)):

- `marvetta.com` and `www.marvetta.com` are custom domains of the Worker
  `marvetta`.
- A redirect rule on the zone `marvetta.com` sends `www` to `marvetta.com`
  with a 308.
- `saas.marvetta.com` and one Worker route there belong to
  [Sous Vide Guide](../sous-vide-guide/web/README.md#domain).

The real code (web app, Convex backend, docs) lives in git history: the last
commit that has it is `d4db59b95c90ae843cc4299dabf54ac81b22f860`. The Convex
deployment and its data were left untouched.

## Reviving it

Revert the commit that made this placeholder (`git log -- projects/marvetta`
finds it), or restore the files by hand:

```sh
git checkout d4db59b95c90ae843cc4299dabf54ac81b22f860 -- projects/marvetta .github/workflows/marvetta-live-preview.yml
```

Then put back the root wiring that commit removed: `dev-marvetta` and the
`@marvetta/web` i18n steps in `package.json`, the `@marvetta/*` tasks in
`turbo.json`, its entries in `knip.json`, `vitest.config.ts`, `.oxlintrc.json`
and `.cursor/`, and the rows in the root and `projects/` READMEs. Run `pnpm install` and `pnpm checks`.
That code deployed to Vercel; its app needs a Cloudflare build first, as in Sous
Vide Guide.
