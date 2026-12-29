/**
 * Deploys `web/` to Cloudflare Workers.
 *
 * Stage `prod` is the Worker `sous-vide-guide`. Any other stage is a Worker
 * Preview of it, named after the stage.
 */
import { providers, state, Website, Worker } from "@alchemy.run/cloudflare";
import { Stack } from "alchemy";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { Config, Effect } from "effect";

const PRODUCTION_STAGE = "prod";

export default Stack(
  "sous-vide-guide",
  { providers: providers(), state: state() },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProduction = stage === PRODUCTION_STAGE;
    const website = yield* Website.Vite("Website", {
      assets: { headers: "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n" },
      // Lets Cloudflare keep pages (`web/src/lib/workers-cache.ts`), per deployed
      // version: leave `crossVersionCache` off, or a deploy would serve old pages.
      cache: { enabled: true },
      env: {
        // Required in production: without it the app runs, but reports nothing.
        VITE_SENTRY_DSN: yield* isProduction
          ? Config.NonEmptyString("VITE_SENTRY_DSN")
          : Config.String("VITE_SENTRY_DSN").pipe(Config.withDefault("")),
        VITE_SENTRY_ENVIRONMENT: isProduction ? "production" : "preview",
        // The commit. It also makes every commit a new build: Alchemy skips the
        // build when neither these props nor the files it hashes changed, and
        // it does not hash workspace packages that only the Vite config uses.
        VITE_SENTRY_RELEASE: yield* Config.String("SENTRY_RELEASE").pipe(Config.withDefault("")),
      },
      name: isProduction ? "sous-vide-guide" : undefined,
      preview: isProduction
        ? undefined
        : { name: stage, of: yield* Worker.ref("Website", { stage: PRODUCTION_STAGE }) },
      rootDir: `${import.meta.dirname}/web`,
    }).pipe(protect(isProduction));
    return { url: website.url };
  }),
);
