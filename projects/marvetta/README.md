# Marvetta

A placeholder. [marvetta.com](https://marvetta.com) serves the static
[`web/public/index.html`](web/public/index.html): no build, no Convex.
[`web/vercel.json`](web/vercel.json) tells the Vercel project so.

Cloudflare serves the same folder at
[marvetta.alexander-8bb.workers.dev](https://marvetta.alexander-8bb.workers.dev),
as static files without a script ([`web/alchemy.run.ts`](web/alchemy.run.ts)).
Deploying works as for
[Sous Vide Guide](../sous-vide-guide/web/README.md#deploy-cloudflare).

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
