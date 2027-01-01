/**
 * Deploys `backend/` to Convex, migrates and seeds it, then deploys `web/` to
 * Cloudflare Workers.
 *
 * Stage `prod` is the live Convex deployment and the Worker `isbabyoutyet`. Any
 * other stage gets a Convex preview of its own and a Worker Preview, named after
 * the stage.
 *
 * **`prod` holds real families' data.** Before changing anything here, read
 * [Keep production safe](../../packages/alchemy-convex/README.md#keep-production-safe).
 */
import { providers as cloudflare, state, Website } from "@alchemy.run/cloudflare";
import { Deployment, Functions } from "@alchemy.run/convex";
import { NodeServices } from "@effect/platform-node";
import { afterPush } from "@isbabyoutyet/backend/scripts/afterPush";
import { LOCAL_DEV_CONVEX_ENV } from "@isbabyoutyet/backend/src/localDevEnv";
import { vapidKeysOf } from "@isbabyoutyet/backend/src/vapidKeys";
import { projectOfProduction, providers as convex, RunAfterPush } from "@workspace/alchemy-convex";
import { Stack } from "alchemy";
import { adopt } from "alchemy/AdoptPolicy";
import type { Input } from "alchemy/Input";
import { map as mapOutput } from "alchemy/Output";
import { Random } from "alchemy/Random";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { passphraseEncryption } from "alchemy/State/PassphraseEncryption";
import { Config, Effect, Layer, Redacted, Schema } from "effect";
import { FetchHttpClient } from "effect/http";

const PRODUCTION_WORKER = "isbabyoutyet";
/** The live Convex deployment, which `socket.isbabyoutyet.com` leads to. */
const PRODUCTION_DEPLOYMENT = "festive-frog-654";

/** GitHub passes a secret nobody has set as an empty string. */
const secret = (name: string) => Config.schema(Schema.Redacted(Schema.NonEmptyString), name);

export default Stack(
  "isbabyoutyet",
  {
    providers: Layer.mergeAll(cloudflare(), convex()),
    state: state().pipe(Layer.provide(passphraseEncryption().pipe(Layer.orDie))),
  },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProduction = stage === "prod";
    const siteUrl = isProduction
      ? "https://isbabyoutyet.com"
      : `https://${stage}-${PRODUCTION_WORKER}.kattcorp.workers.dev`;
    // Signs what the Worker and Convex send each other. Production's is set by
    // hand in Convex too.
    const webBackendSecret = isProduction
      ? yield* secret("WEB_BACKEND_SECRET")
      : (yield* Random("WebBackendSecret")).text;

    const rootDir = `${import.meta.dirname}/backend`;
    const deployment = yield* Deployment("Backend", {
      project: {
        projectId: isProduction
          ? yield* projectOfProduction({
              deploymentName: PRODUCTION_DEPLOYMENT,
              projectId: yield* Config.Int("CONVEX_PRODUCTION_PROJECT_ID"),
            }).pipe(Effect.orDie)
          : yield* Config.Int("CONVEX_PREVIEW_PROJECT_ID"),
      },
      type: isProduction ? "prod" : "preview",
    }).pipe(adopt(isProduction), protect(isProduction));
    const functions = yield* Functions("Functions", {
      deployment,
      // Production's variables live in Convex alone. A name listed here would be
      // Alchemy's to overwrite and to delete, encryption keys included.
      env: isProduction ? {} : yield* previewEnv({ siteUrl, webBackendSecret }),
      memo: false, // Else it misses changes in the workspace packages it imports.
      rootDir,
    }).pipe(protect(isProduction));
    const backend = yield* RunAfterPush("Migrate", {
      deployment,
      functions,
      rootDir,
      run: afterPush({ isPreview: !isProduction, logReaders: "everyone" }).pipe(
        Effect.provide(Layer.merge(FetchHttpClient.layer, NodeServices.layer)),
      ),
    });

    const website = yield* Website.Vite("Website", {
      assets: { headers: "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n" },
      // Only `AnonymousReads` may be cached (`web/README.md#caching-there`), per
      // deployed version: leave `crossVersionCache` off.
      cache: { enabled: false },
      entrypoints: {
        AnonymousReads: { cache: { enabled: true } },
        default: { cache: { enabled: false } },
      },
      env: {
        // The custom domains, once the migrations are done.
        VITE_CONVEX_SITE_URL: isProduction
          ? mapOutput(backend.siteUrl, () => "https://actions.isbabyoutyet.com")
          : backend.siteUrl,
        VITE_CONVEX_URL: isProduction
          ? mapOutput(backend.url, () => "https://socket.isbabyoutyet.com")
          : backend.url,
        // Required in production: without it the app runs, but reports nothing.
        VITE_SENTRY_DSN: yield* isProduction
          ? Config.NonEmptyString("VITE_SENTRY_DSN")
          : Config.String("VITE_SENTRY_DSN").pipe(Config.withDefault("")),
        VITE_SENTRY_ENVIRONMENT: isProduction ? "production" : "preview",
        // The commit. It also makes every commit a new build (see Sous Vide Guide's).
        VITE_SENTRY_RELEASE: yield* Config.String("SENTRY_RELEASE").pipe(Config.withDefault("")),
        VITE_SITE_URL: siteUrl,
        WEB_BACKEND_SECRET: webBackendSecret,
        ...(isProduction
          ? { CONVEX_LOG_STREAM_SECRET: yield* secret("CONVEX_LOG_STREAM_SECRET") }
          : undefined),
      },
      // Loads `web/.env.preview`.
      mode: isProduction ? undefined : "preview",
      name: isProduction ? PRODUCTION_WORKER : undefined,
      // By name, not `Worker.ref`: that reads production's state, whose secrets
      // only production's passphrase opens.
      preview: isProduction ? undefined : { name: stage, of: PRODUCTION_WORKER },
      rootDir: `${import.meta.dirname}/web`,
    }).pipe(protect(isProduction));
    return { url: website.url };
  }),
);

/**
 * A preview's Convex variables. None is a secret of ours: the random ones are
 * made once per stage and kept in its state. `VERCEL_ENV` is left out, which
 * makes `emailSender.ts` log every email instead of sending it.
 */
const previewEnv = Effect.fn("previewEnv")(function* (opts: {
  siteUrl: string;
  webBackendSecret: Input<Redacted.Redacted<string>>;
}) {
  const vapid = mapOutput((yield* Random("VapidKey")).text, (seed) =>
    vapidKeysOf(Redacted.value(seed)),
  );
  return {
    ...LOCAL_DEV_CONVEX_ENV,
    BETTER_AUTH_SECRET: (yield* Random("AuthSecret")).text,
    SITE_URL: opts.siteUrl,
    VAPID_PRIVATE_KEY: mapOutput(vapid, (keys) => Redacted.make(keys.privateKey)),
    VAPID_PUBLIC_KEY: mapOutput(vapid, (keys) => keys.publicKey),
    WEB_BACKEND_SECRET: opts.webBackendSecret,
  };
});
