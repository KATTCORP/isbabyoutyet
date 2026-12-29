# Toy projects

A pnpm + Turborepo monorepo of personal toy projects and the libraries they
share. `AGENTS.md` files are symlinks to the `README.md` beside them: one doc per
directory, for humans and agents alike. Read the one closest to the code you
are changing; each links further down.

| Path | What |
| --- | --- |
| [`projects/isbabyoutyet/`](projects/isbabyoutyet/README.md) | **Is Baby Out Yet?** ([isbabyoutyet.com](https://isbabyoutyet.com)): web app, Convex backend, email templates |
| [`projects/sous-vide-guide/`](projects/sous-vide-guide/README.md) | **Sous Vide Guide** ([sous-vide.katt.dev](https://sous-vide.katt.dev)): web app |
| [`projects/strongbysofie/`](projects/strongbysofie/README.md) | **Strong by Sofie** ([strongbysofie.se](https://strongbysofie.se)): course site, Convex backend |
| [`projects/`](projects/README.md) | Rules shared by every `projects/*/web` |
| [`packages/`](packages/) | Shared libraries: [`ui`](packages/ui/README.md) (vanilla shadcn only, reinstalled with its CLI), [`ui-patterns`](packages/ui-patterns/README.md) (the repo's own UI: `form`, headless patterns `ask`, `system-browser`, and `mode-toggle` and `overlays` on top of shadcn), [`alchemy-convex`](packages/alchemy-convex/README.md), [`convex-cli`](packages/convex-cli/README.md), [`convex-query`](packages/convex-query/README.md), [`browser-support`](packages/browser-support/README.md), [`cdn-purge`](packages/cdn-purge/README.md), `runtime`, `scripts`, `oxlint-plugins` |
| [`.agents/skills/`](.agents/skills/) | Agent skills (third-party ones are pinned in `skills-lock.json`) |
| [`.repos/`](#vendored-source) | Read-only upstream sources managed by `vendor-src` |

## Setup

Requires Node.js 24 ([`.nvmrc`](.nvmrc)).

```sh
pnpm install
pnpm dev                              # every workspace
pnpm dev-isbaby                       # Is Baby Out Yet? only
pnpm dev-sous                         # Sous Vide Guide only
pnpm dev-sofie                        # Strong by Sofie only
pnpm checks                           # format, typecheck, changed tests, knip; run before calling work done
pnpm clean                            # wipe caches and reinstall
```
## Repo-wide rules

- **TypeScript:** follow
  [`typescript-best-practices`](.agents/skills/typescript-best-practices/SKILL.md).
  [`.oxlintrc.json`](.oxlintrc.json) enforces the rest (for example, at most
  two params per function), and web apps add stricter rules.
- **Object literals:** never leave one loose. An object bound to a variable,
  or returned from a function declared on its own, names the type it fills
  in: `const input: TimelineInput = { … }`, `{ … } satisfies TimelineInput`
  (or `as const satisfies`), or the function's return type. Use the type the
  consumer already exports, not `Record<string, unknown>` or `object`. A
  literal passed straight to a call is typed by its parameter.
  `workspace/no-untyped-object-literal` enforces it.
- **Routes:** no `beforeLoad` that the router waits for
  (`workspace/no-async-before-load`): it runs before every loader under it,
  one route after the other. A guard that reads data throws `redirect()` /
  `notFound()` from its `loader`, and child routes load what they need
  themselves. A synchronous `beforeLoad` is fine. See
  [`no-loader-waterfalls`](.agents/skills/no-loader-waterfalls/SKILL.md).
- **Tests:** prefer Vitest/jsdom over a browser. Only use a computer-use agent
  if the user asks for a walkthrough or the change needs a real viewport.
  `vi.mock` / `vi.hoisted` / `vi.doMock` are banned (`no-mock`). Build a seam
  instead: inject the dependency as a parameter or prop. `vi.fn`, `vi.spyOn`,
  and `vi.stubGlobal` (for host APIs) are fine. Use `await using` for cleanup,
  not lifecycle hooks or `try/finally`.
- **Pull requests:** fill every section of
  [`.github/pull_request_template.md`](.github/pull_request_template.md).
  For stacks, follow [`create-stacked-prs`](.agents/skills/create-stacked-prs/SKILL.md),
  and link them as a native GitHub stack with `gh stack link`.
  In **Screenshots / video**, attach screenshots for visible UI changes and a
  short video for interactions. Otherwise write `None — <reason>`. Do not open
  a browser just to fill this section.
  In **Links**, link this PR's Vercel preview of each changed page;
  `pnpm preview-urls` prints the preview URLs for the branch.
  Write each PR body to a file only you use: a fresh `mktemp` file, or a
  path named after the branch inside your own temp dir. Never a shared fixed
  name like `pr.md` or `body.md` in a shared scratch directory: agents
  working in parallel overwrite each other's file. After `gh pr create` or
  `gh pr edit --body-file`, read the body back with
  `gh pr view <n> --json title,body` and check it describes that PR's own
  change before moving on.
- **Effect:** before writing Effect code, read
  [`.repos/effect/LLMS.md`](.repos/effect/LLMS.md), then treat `.repos/effect/`
  (implementation, tests, and docs) as the source of truth for idiomatic
  usage. Prefer its patterns over guesses or web search, especially for APIs
  that changed in v4. Code that uses Effect gets the `anti-slop-effect` lint
  rules through an `.oxlintrc.json` override; add new Effect code to its
  `files` list. Test it with `@effect/vitest`: `it.effect` gives each test a
  fresh `TestConsole` and `TestClock`, while `layer(...)` shares one set of
  services across its whole block, so keep per-test fakes in `it.effect`.
- **Alchemy:** treat `.repos/alchemy/` (source, `examples/`, `website/` docs and
  `packages/integration-tests/`) as the source of truth. Before writing a
  resource or helper, find the nearest one there and follow it.

<!-- vendor-src:start -->

## Vendored Source

Source for this project's key dependencies is vendored under `.repos/`, pinned to the installed versions. When a question is about how one of these libraries actually behaves, read its vendored source — implementation, tests, examples — instead of relying on docs, memory, or web search. The trees are read-only reference material; see `.repos/AGENTS.md` before touching or citing them.

### Vendored packages

- `effect@4.2.1` → `.repos/effect`
- `@tanstack/react-start@1.170.1`, `@tanstack/react-router` → `.repos/router`
- `alchemy@2.0.0-beta.88`, `@alchemy.run/cloudflare`, `@alchemy.run/convex` → `.repos/alchemy`

<!-- vendor-src:end -->
