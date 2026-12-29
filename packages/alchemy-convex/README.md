# Convex in an Alchemy stack

Lets a project's `alchemy.run.ts` push its Convex backend and hand the URLs to
the web build. A thin layer on the official
[`@alchemy.run/convex`](https://alchemy.run/convex/setup)
([source](../../.repos/alchemy/packages/convex/src)), which does the pushing.

> Rehearsed on Convex Cloud with made-up data, without the web app. No project
> uses it yet. See [what that proved](#proven-on-convex-cloud).

## Example

For a project with `backend/` and `web/`, as `projects/example/alchemy.run.ts`:

```ts
import { providers as cloudflare, state, Website, Worker } from "@alchemy.run/cloudflare";
import { ConvexBackend, providers as convex } from "@workspace/alchemy-convex";
import { runFunction } from "@workspace/convex-cli";
import { Stack } from "alchemy";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { passphraseEncryption } from "alchemy/State/PassphraseEncryption";
import { Config, Effect, Layer, Schema } from "effect";

const run = (functionName: string) => runFunction({ args: {}, functionName, returns: Schema.Null });

export default Stack(
  "example",
  {
    providers: Layer.mergeAll(cloudflare(), convex()),
    state: state().pipe(Layer.provide(passphraseEncryption().pipe(Layer.orDie))),
  },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProduction = stage === "prod";
    const siteUrl = isProduction
      ? "https://example.com"
      : `https://${stage}-example.kattcorp.workers.dev`;

    const backend = yield* ConvexBackend("Backend", {
      env: {
        BETTER_AUTH_SECRET: yield* Config.Redacted("BETTER_AUTH_SECRET"),
        SITE_URL: siteUrl,
      },
      migrate: run("migrations:runAll"),
      preview: {
        projectId: 123_456,
        seed: Effect.all([run("demoReset:resetDemoData"), run("seed:seedDemoData")]),
      },
      production: {
        deploymentName: "happy-otter-123",
        fixedEnv: ["BETTER_AUTH_SECRET"],
        // Only with custom domains, which stay set up in the Convex dashboard.
        siteUrl: "https://actions.example.com",
        url: "https://socket.example.com",
      },
      rootDir: `${import.meta.dirname}/backend`,
    });

    const website = yield* Website.Vite("Website", {
      env: {
        VITE_CONVEX_SITE_URL: backend.siteUrl,
        VITE_CONVEX_URL: backend.url,
        VITE_SITE_URL: siteUrl,
      },
      name: isProduction ? "example" : undefined,
      preview: isProduction
        ? undefined
        : { name: stage, of: yield* Worker.ref("Website", { stage: "prod" }) },
      rootDir: `${import.meta.dirname}/web`,
    }).pipe(protect(isProduction));
    return { url: website.url };
  }),
);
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
  so is one that still has the project's default value. One that left `env` and
  comes back counts as set by something else. For keys that must never
  change, name them in `fixedEnv`: the plan fails unless production has exactly
  the value in `env`.
- **Documents that don't fit the new schema:** the deploy fails and changes
  nothing. The error names the table and the document's ID, never its contents.
- **`seed` does not run.** `migrate` does, with a key that can only call
  functions.
- **What `migrate` prints is left out of the logs:** `console.log`, and the
  document that a failed write quotes. A failure still names the function, the
  request ID, the table and the validator. The rest is in the deployment's logs
  in the Convex dashboard. Have migrations return `null`: `runFunction` prints a
  result it can't decode.
- **"You do not have permission … (deployment:data:view)"** from `migrate` can
  mean that the function doesn't exist.

## Previews

Every other stage gets its own preview deployment, named after the stage and
deleted with it.

- `migrate`, then `seed`, run after every push, so keep both safe to repeat.
- Documents that don't fit the new schema: the preview is emptied and pushed
  again. Its URL and variables stay.
- **A preview someone promoted to production is left alone.** Every step asks
  Convex for the live type first, and refuses anything but a preview: planning,
  pushing, migrating, seeding, emptying and deleting. (Alchemy alone would make
  it a preview again.) Its pull request can't deploy any more, not even without
  state, as long as the deployment keeps its `preview/pr-…` reference. For the
  closing job to pass, delete the stage's Alchemy state of `Backend` by hand:
  `pnpm alchemy state delete example/pr-1/Backend --recursive`.
- Convex deletes old previews by itself. The next deploy makes a new one, with a
  new URL.

## `migrate` and `seed`

Effects that use [`@workspace/convex-cli`](../convex-cli/README.md), such as
`runFunction`. Its CLI gets a key for that one deployment, made for the run and
deleted after it. The URLs settle only once both have succeeded, so the web app
is not deployed when one fails.

## Tokens

Set `CONVEX_ACCESS_TOKEN` to a **team access token** (team settings, "Access
tokens"). Alchemy takes no other kind: no project token, and none of the deploy
keys the Vercel builds use. It can do whatever its maker can, in every project of
that team, so make it as a service account.

**Jobs that deploy previews must not hold production's token.** They run a pull
request's code. What Convex offers, from its
[docs](https://docs.convex.dev/team-management/role-actions):

| Token for preview jobs                                                             | Plan     | Reach into production                                                                                        |
| ---------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| Of a second team that holds only previews (`preview.projectId` is there)           | Any      | None                                                                                                         |
| Of a member whose custom role is limited to `project:id=…:deployment:type=preview` | Business | None, if the role grants nothing else there                                                                  |
| Of a member with the Developer role, and Project Admin nowhere                     | Any      | Can't push, write or delete. **Can read everything:** documents, variables with their secrets, logs, backups |

So: a second team, unless the team is on Business. On GitHub, keep production's
token in an environment that only `main` may use, and the other as a repository
secret. `cloudflare.yml` does not do this yet.

**Alchemy's state holds the secrets in `env` too.** The store gives them to
anyone with our Cloudflare token, which preview jobs have.
`passphraseEncryption()`, as above, encrypts them with
`ALCHEMY_STATE_PASSPHRASE`: give production and previews different ones.
Previews read production's `Website` record, so put no secret in that one's `env`.

## Move an existing project over

> **Leave the project out of `cloudflareProjects.ts` until step 13.** Once that
> line is merged, `main` deploys production by itself. The steps before it are
> done by hand.

### Write the stack

`web/` has to run on Cloudflare Workers first, as
[Sous Vide Guide's](../../projects/sous-vide-guide/web/README.md#deploy) does.
Leave the Vercel build and its scripts as they are: they keep deploying the
project until the end.

1. **Add the stack** at the project's top level, like
   [Sous Vide Guide's](../../projects/sous-vide-guide/package.json). Its
   `package.json` must depend on the project's `backend` and `web`, this package
   and `@workspace/convex-cli`: that is how `cloudflare.yml` knows what a change
   deploys.
2. **`production.deploymentName`** is the first part of production's
   `.convex.cloud` URL.
3. **`preview.projectId`** is an empty project's, in the team that
   [holds only previews](#tokens). Make one in the dashboard, then ask for its ID
   with that team's token:

   ```sh
   convex() { curl -s -H "Authorization: Bearer $PREVIEW_TEAM_TOKEN" "https://api.convex.dev/v1$1"; }
   convex "/teams/$(convex /token_details | jq .teamId)/projects" | jq '.items[] | {id, name}'
   ```

4. **List every variable in `env`,** from the project's `vercelEnv.ts` and
   `configureVercel.ts`. Keep the checks those make, such as Strong by Sofie's
   `personalDataKeyProblem` and its refusal of the development key on production.
   - Put the keys that must never change in `fixedEnv`: `BETTER_AUTH_SECRET`,
     `PERSONAL_DATA_KEY`. A wrong value then fails the plan, now and later.
   - Any other variable with another value on production fails the first deploy
     before anything is written, with `--adopt` too. The exception is one that
     has the project's default value: that one is replaced.
   - **From the second deploy on, a value you change in `env` replaces
     production's.**
   - Variables you don't list, or stop listing, stay on production.
5. **Move the steps after the push:** migrations to `migrate`, demo data to
   `seed`. Give `web/` the URLs through `env`, under the names it already reads.

### Rehearse on a throwaway project

6. **Try the project's own stack without real data.** In the preview team, make
   another project with a production deployment. In a copy of the stack that you
   don't merge, use its two IDs and made-up values, and **rename the stack and
   the Worker**, say to `example-rehearsal`: under the real name, Alchemy would
   remember the throwaway deployment as production, and refuse the real one.

   Deploy `prod` first, as in steps 8 to 11: a preview needs its Worker. Then
   deploy and destroy `pr-0`. [Most of it is proven](#proven-on-convex-cloud).
   Check what is not:
   - [ ] The web app gets the URLs, on `prod` and on `pr-0`.
   - [ ] With a custom domain on production, a push still succeeds (if the
         project has one).
   - [ ] A token of another team fails the plan of `prod`, and `destroy` of
         `pr-0` with it deletes no state.
   - [ ] `GET <deployment URL>/api/v1/list_environment_variables` (with
         `Authorization: Convex <token>`) lists every variable the dashboard
         does. **Check this on the real production too, just before step 11.** If
         it hides any, [stop](#secret-variables).

   Afterwards, delete the project in Convex, the Worker in Cloudflare, and
   Alchemy's memory of both:

   ```sh
   pnpm alchemy state delete example-rehearsal --recursive --env-file <the same file>
   ```

### Deploy production by hand

7. **Merge the stack,** without a line in `cloudflareProjects.ts`. When Vercel is
   done with `main`, check that commit out: the first push then changes no code.
8. **Collect production's values** in a file outside this public repository, for
   `--env-file`. Run the next steps in a clean shell: what the file lacks is
   taken from there.
   - `CONVEX_ACCESS_TOKEN`: production's team
   - `ALCHEMY_STATE_PASSPHRASE`: a new one. Keep a copy
   - `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
   - everything `alchemy.run.ts` reads for `prod`. Copy the values in use from
     Convex's dashboard: Vercel doesn't show sensitive ones
9. **Back production up** in the Convex dashboard, files included. Keep a copy of
   the keys in `fixedEnv` as well.
10. **Read production's plan,** in `projects/example`. It writes nothing to
    Convex:

    ```sh
    CI=true pnpm alchemy plan --stage prod --env-file ~/example-prod.env
    ```

    For Convex it must say exactly this:
    - `Backend/Functions`: create. Alchemy starts to keep track of the push.
      Nothing is made at Convex.
    - `Backend/Migrate`: run, if you set `migrate`.

    Stop if it names a `Convex.Deployment` or a `Convex.Project`, or says replace
    or delete anywhere. If it fails, the message says what is wrong: the name,
    the token, or a variable in `fixedEnv`.

11. **Deploy it,** and check that the live site still works:

    ```sh
    CI=true pnpm alchemy deploy --yes --stage prod --env-file ~/example-prod.env
    ```

12. **Now try a preview,** which needs production's Worker. Its file has the
    preview team's token, another passphrase, and no value of production's:

    ```sh
    CI=true pnpm alchemy deploy --yes --stage pr-0 --env-file ~/example-preview.env
    CI=true pnpm alchemy destroy --yes --stage pr-0 --env-file ~/example-preview.env
    ```

### Let GitHub do it

13. **Open one pull request** that turns it on:
    - the project's line in `cloudflareProjects.ts`
    - in `cloudflare.yml`, both sets of values for the deploy step, production's
      from an environment that only `main` may use, and the preview's token and
      passphrase for the step that deletes previews. Add them on GitHub first
    - a higher `timeout-minutes` for the deploy job. A `start_push` that ends in
      a 408 takes about five minutes, and so can the second try. The job now
      stops after four

    It gets a preview of its own, the first one GitHub makes. **Merging it
    deploys production,** and so does every later change to the project on `main`.

14. **Once that deploy of `main` has passed,** and not before, take the push out
    of the Vercel build. Until then both push `main`, and if they collide one of
    them fails: run it again. If Vercel still serves the site, its build must get
    the URLs that `deploy:vercel` wrote from somewhere else.

To go back, remove the line from `cloudflareProjects.ts` and let Vercel push
again: the deployment and its data are where they were. Don't destroy the stage;
Alchemy refuses.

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

## Proven on Convex Cloud

In December 2026, with `ConvexBackend` alone, Alchemy's local state, and two
throwaway projects. Outcomes were read back from Convex's API and over HTTP.

Production:

- The first plan says what [step 10](#deploy-production-by-hand) says, and writes
  nothing. Later ones say `Backend/Functions`: update.
- Every deploy pushes and migrates, changed or not. No key is left behind.
- `migrate`'s key calls functions. Reading or writing variables, reading a table,
  export, import, logs, queries typed by hand and a push were each refused.
- A variable not in `env` stays. A conflicting one fails with and without
  `--adopt`, and a default one is replaced. A wrong or missing `fixedEnv` value,
  a name that isn't there, a preview's name or a bad token fails before any write.
- Documents that don't fit: variables, functions and documents stay as they were,
  and the error quotes none.
- `destroy`, dropping the backend, and moving to another production are refused.
  So is `destroy` after a first deploy that failed.

Previews:

- Deploy, migrate, seed, both URLs, and `destroy`, which deletes the deployment.
  It can still answer for some seconds.
- Documents that don't fit: emptied and pushed again, with the same URL and
  variables.
- One that Convex no longer has gets a successor with a new URL. With its state
  lost, a preview is found again by its reference.
- **Promoted, through the API** (`PATCH /deployments/<name>` with
  `{"deploymentType": "prod", "expiresAt": null}`): plan, deploy, `--force` and
  `destroy` are refused, and its data stays. The reference stays as well, so
  this holds with the state deleted. With the reference changed _and_ the state
  deleted, a deploy makes a second deployment and leaves the promoted one.

Not proven: the web app and Cloudflare's state store, a custom domain, a token of
another team, promotion in the dashboard, components, files, and the second try
after a `start_push` 408.

### Secret variables

`list_environment_variables` listed every variable, as the dashboard's own query
did. But Convex is adding variables that can't be read back: its docs, its API's
errors and its CLI from 1.52 know them, though a deployment could not make one
yet. **Don't mark a variable that is in `env` as a secret.** By its docs the list
would leave it out. Alchemy would then take it for missing and overwrite it, and
delete it when the push fails. In `fixedEnv`, it would fail every plan.

## Tests

`pnpm test` runs the real providers and the real Alchemy engine on a fake Convex
([`fakeConvex.ts`](src/test/fakeConvex.ts)) that records every write.

`src/localBackend.test.ts` uses the real CLI and a real local backend, for the
refused push and the emptying. It needs a backend binary, so CI skips it:

```sh
CONVEX_LOCAL_BACKEND=~/.cache/convex/binaries/<version>/convex-local-backend \
  pnpm vitest run --testTimeout 60000 src/localBackend.test.ts
```
