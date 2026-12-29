# Convex in an Alchemy stack

Lets a project's `alchemy.run.ts` push its Convex backend and hand the URLs to
the web build. A thin layer on the official
[`@alchemy.run/convex`](https://alchemy.run/convex/setup)
([source](../../.repos/alchemy/packages/convex/src)), which does the pushing.

> Never run against Convex Cloud yet. See [Tests](#tests).

```ts
Effect.gen(function* () {
  const backend = yield* ConvexBackend("Backend", {
    env: { API_KEY: yield* Config.Redacted("API_KEY"), SITE_URL: siteUrl },
    migrate: runMigrations,
    preview: { projectId: 123456, seed: seedDemoData },
    production: { deploymentName: "happy-otter-123", fixedEnv: ["API_KEY"] },
    rootDir: `${import.meta.dirname}/backend`,
  });
  return { api: backend.url, httpActions: backend.siteUrl };
});
```

## Production

The `prod` stage pushes to the deployment you name, and nothing else:

- **It is never a resource.** Alchemy's own `Deployment` makes a new, empty
  production when it finds none, and its `Project` tags the project, which lets
  `alchemy nuke` delete production. So this package only looks the deployment
  up, on every plan. No plan can create, replace or delete it, so there is no
  deletion protection to keep on.
- **Missing, or not a `prod` deployment:** the plan fails before any write.
- **The push is protected.** `alchemy destroy --stage prod`, dropping
  `ConvexBackend` from the stack, or naming another deployment is refused
  before anything runs.
- **No variable is ever deleted.** One that leaves `env` stays on production.
  Remove it by hand in the Convex dashboard. (A failed push does take back the
  variables it had just added.)
- **A variable something else set** to another value fails the deploy, with
  `--adopt` too. To take it over, first make the two values the same.
- **One this stack set before is replaced** when its value in `env` changes, and
  so is one that still has the project's default value. For keys that must never
  change, name them in `fixedEnv`: the plan fails unless production has exactly
  the value in `env`.
- **Documents that don't fit the new schema:** the deploy fails and changes
  nothing. The error names the table and the document's ID, never its contents.
- **`seed` does not run.** `migrate` does, with a key that can only call
  functions.

## Previews

Every other stage gets its own preview deployment, named after the stage and
deleted with it.

- `migrate`, then `seed`, run after every push, so keep both safe to repeat.
- Documents that don't fit the new schema: the preview is emptied and pushed
  again. Its URL and variables stay.
- **A preview someone promoted to production is left alone.** Every step asks
  Convex for the live type first, and refuses anything but a preview: planning,
  pushing, migrating, seeding, emptying and deleting. (Alchemy alone would make
  it a preview again.) Its pull request can't deploy any more. For the
  closing job to pass, delete the stage's Alchemy state of `Backend` by hand.
- Convex deletes old previews by itself. The next deploy makes a new one, with a
  new URL.

## `migrate` and `seed`

Effects that use [`@workspace/convex-cli`](../convex-cli/README.md), such as
`runFunction`. Its CLI gets a key for that one deployment, made for the run and
deleted after it. The URLs settle only once both have succeeded, so the web app
is not deployed when one fails.

## What comes from where

Alchemy: the push with a short-lived key, setting the variables and putting them
back when it fails, a preview per stage, protection from `destroy` if you ask.

| Added here                                                   | Alchemy alone                            |
| ------------------------------------------------------------ | ---------------------------------------- |
| Production is only looked up, its variables never deleted    | Creates it if missing; deletes variables |
| Promoted previews are left alone                             | Turns them back into previews            |
| A preview is emptied when its documents don't fit the schema | Fails                                    |
| One more try after a `start_push` 408                        | Fails                                    |
| Stored documents kept out of the logs                        | Prints the one that doesn't fit          |
| Pushes on every deploy                                       | Misses changes in workspace packages     |
| `migrate` and `seed`                                         | `Action`, without a key for the CLI      |

Neither: log streams to Sentry (`setupConvexLogStream`), Resend webhooks (the
projects' `setup:*` scripts), and merge queue builds (deploy no stack for them).

## Tests

`pnpm test` runs the real providers and the real Alchemy engine on a fake Convex
([`fakeConvex.ts`](src/test/fakeConvex.ts)) that records every write.

`src/localBackend.test.ts` uses the real CLI and a real local backend, for the
refused push and the emptying. It needs a backend binary, so CI skips it:

```sh
CONVEX_LOCAL_BACKEND=~/.cache/convex/binaries/<version>/convex-local-backend \
  pnpm vitest run --testTimeout 60000 src/localBackend.test.ts
```
