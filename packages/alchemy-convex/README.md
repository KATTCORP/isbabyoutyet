# Convex in an Alchemy stack

A project's `alchemy.run.ts` uses the official
[`@alchemy.run/convex`](https://alchemy.run/convex/setup)
([source](../../.repos/alchemy/packages/convex/src)) directly. This package adds
three small things to it:

- **`RunAfterPush`** runs migrations and seeds after each push, and holds the
  site back until they succeed. Alchemy pushes, but runs no functions.
- **`projectOfProduction`** stops a deploy whose project ID leads to another
  production than the one it names.
- **`providers()`** is `Convex.providers()`, but a push refused over stored
  documents doesn't print them. GitHub shows this repo's logs to all.
  `RunAfterPush` hides what functions print, too. What is left names the
  function, request ID, table, document ID and validator. The rest is in the
  Convex dashboard.

> [Is Baby Out Yet?](../../projects/isbabyoutyet/alchemy.run.ts) has the first
> stack. On 2026-12-29 a copy of it ran on the real Convex Cloud and Cloudflare:
> it adopted a production deployment, pushed, migrated, made and destroyed
> previews, and refused to destroy production. Variables set by hand stayed as
> they were.

## Example

`projects/example/alchemy.run.ts`, for a project with `backend/` and `web/`:

```ts
import { providers as cloudflare, state, Website } from "@alchemy.run/cloudflare";
import { Deployment, Functions } from "@alchemy.run/convex";
import { projectOfProduction, providers as convex, RunAfterPush } from "@workspace/alchemy-convex";
import { runFunction } from "@workspace/convex-cli";
import { Stack } from "alchemy";
import { adopt } from "alchemy/AdoptPolicy";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { passphraseEncryption } from "alchemy/State/PassphraseEncryption";
import { Config, Effect, Layer, Schema } from "effect";

const run = (functionName: string) => runFunction({ args: {}, functionName, returns: Schema.Null });
const migrate = run("migrations:runAll");
const seed = run("seed:seedDemoData");

export default Stack(
  "example",
  {
    providers: Layer.mergeAll(cloudflare(), convex()),
    state: state().pipe(Layer.provide(passphraseEncryption().pipe(Layer.orDie))),
  },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProd = stage === "prod";
    const rootDir = `${import.meta.dirname}/backend`;

    const deployment = yield* Deployment("Backend", {
      project: {
        projectId: isProd
          ? yield* projectOfProduction({
              deploymentName: "happy-otter-123",
              projectId: 111_111,
            }).pipe(Effect.orDie)
          : 222_222,
      },
      type: isProd ? "prod" : "preview",
    }).pipe(adopt(isProd), protect(isProd));
    const functions = yield* Functions("Functions", {
      deployment,
      env: { BETTER_AUTH_SECRET: yield* Config.Redacted("BETTER_AUTH_SECRET") },
      memo: false, // Else it misses changes in the workspace packages it imports.
      rootDir,
    }).pipe(protect(isProd));
    const backend = yield* RunAfterPush("Migrate", {
      deployment,
      functions,
      rootDir,
      run: isProd ? migrate : Effect.andThen(migrate, seed),
    });

    const website = yield* Website.Vite("Website", {
      env: { VITE_CONVEX_SITE_URL: backend.siteUrl, VITE_CONVEX_URL: backend.url },
      name: isProd ? "example" : undefined,
      preview: isProd ? undefined : { name: stage, of: "example" },
      rootDir: `${import.meta.dirname}/web`,
    }).pipe(protect(isProd));
    return { url: website.url };
  }),
);
```

- **Take the URLs from `RunAfterPush`,** or the site won't wait. They are the
  `.convex.cloud` and `.convex.site` ones. For a custom domain, keep the wait:
  `isProd ? mapOutput(backend.url, () => "https://socket.example.com") : backend.url`
  (`import { map as mapOutput } from "alchemy/Output"`).
- **Name production's Worker in `preview.of`.** `Worker.ref` reads production's
  state. Once that holds a secret, only production's passphrase opens it, and
  every preview fails with "wrong passphrase".
- **A mutation gets one second** on Convex Cloud, less than a local backend
  allows. Hash passwords for a seed in an action.
- `run` runs on every deploy, so it must be safe to repeat. Its key can only call
  functions and dies within the hour. Alchemy's state keeps it.

## Keep production safe

- **Keep both `protect(isProd)`.** Without the one on `Functions`,
  `alchemy destroy --stage prod` **deletes production's variables**, encryption
  keys included, before Alchemy refuses to delete the deployment.
- **`env` rules the variables it lists.** Take a name out, and the next deploy
  deletes it from production. Change a value, and it is replaced. Names that were
  never listed are left alone. If one already has another value, the first deploy
  fails and writes nothing, unless that value is the project's default.
- **Never pass `--adopt`:** it overwrites those values.
- **Never declare production's `Convex.Project`.** Alchemy would tag it, and
  `alchemy nuke` deletes the deployments of tagged projects, protected or not.
- **Keep `projectOfProduction`.** Alchemy adopts whatever production it finds in
  the project, and pushes over it. If the ID changes later, it moves the
  deployment there.
- **Don't promote a preview to production:** the next deploy makes it a preview
  again, and closing the pull request deletes it.
- **Don't mark a variable in `env` as secret in Convex** once it offers that. By
  its docs, such variables are missing from the list Alchemy reads. It would
  overwrite them, and delete them when a push fails.

If a preview's documents don't fit the new schema, its deploy fails. Migrate
them, or destroy the stage and deploy again.

## Tokens

- **`CONVEX_ACCESS_TOKEN`** is a team access token. It can do anything in its
  team, so **production gets a team of its own**, apart from previews: preview
  jobs run a pull request's code.
- On GitHub, production's token goes in an environment that only `main` may use.
- **`ALCHEMY_STATE_PASSPHRASE`** encrypts the secrets in Alchemy's state, which
  anyone with our Cloudflare token can read. Production and previews each get
  their own.

## Move a project over

> Leave it out of `cloudflareProjects.ts` until step 6. From then on, `main`
> deploys production by itself.

1. **Write the stack** next to `backend/` and `web/`, with a `package.json` that
   depends on both and on this package. `web/` must run on Workers first. List
   every variable the backend reads in `env`, or none on `prod` to leave the live
   ones to Convex, as Is Baby Out Yet? does. Leave the Vercel build alone.
2. **Rehearse** in a copy you don't merge: another stack name and Worker, and a
   throwaway project that has a production deployment. Deploy `prod` twice, then
   deploy and destroy `pr-0`. Check the site's URLs, and that a variable set by
   hand stays. Delete it all after.
3. **Back up production** in the Convex dashboard, files included. Copy its
   variables somewhere safe as well.
4. **Read the plan:** `CI=true pnpm alchemy plan --stage prod --env-file <file>`.
   `Backend` must say _adopted_. If it says _create_, stop: the project ID or the
   token is wrong, and Alchemy would make a second, empty production. Stop at any
   _replace_ or _delete_ too. (Later plans do replace `MigrateKey`.)
5. **Deploy `prod` by hand,** with `deploy --yes`, and check the live site. Then
   try `pr-0`, which needs production's Worker.
6. **Let GitHub do it:** in one pull request, add the project to
   `cloudflareProjects.ts`, and the tokens and a longer timeout to
   `cloudflare.yml`. Once `main` has deployed, take the push out of the Vercel
   build.

To go back, undo step 6. The deployment and its data are where they were.
