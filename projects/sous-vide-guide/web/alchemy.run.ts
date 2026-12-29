/**
 * Deploys this app to Cloudflare Workers.
 *
 * Stage `prod` is the Worker `sous-vide-guide`, at sous-vide.katt.dev. Any
 * other stage is a Worker Preview of it, named after the stage.
 */
import { CustomHostname, DNS, providers, state, Website, Worker } from "@alchemy.run/cloudflare";
import { Stack } from "alchemy";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { Config, Effect } from "effect";

const PRODUCTION_STAGE = "prod";

/**
 * Temporary, until `katt.dev` itself moves to Cloudflare: then this is
 * `domain: HOSTNAME` on the Worker, and everything about `SAAS_ZONE` goes.
 *
 * A Worker can only serve a hostname of a zone in this account, and
 * `katt.dev` is still at Vercel. So `marvetta.com`'s zone takes the hostname in
 * ("Cloudflare for SaaS"), and `sous-vide.katt.dev` is a CNAME at Vercel to
 * `SAAS_ORIGIN`. Only the route below leads to this Worker. Marvetta's Worker
 * has custom domains for its own names and no route, so neither gets the
 * other's requests; without the route they would end at an address that
 * answers nothing.
 */
const HOSTNAME = "sous-vide.katt.dev";
const SAAS_ZONE = "afba407121eb804f2f4139621e8e256c";
const SAAS_ORIGIN = "saas.marvetta.com";

export default Stack(
  "sous-vide-guide",
  { providers: providers(), state: state() },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProduction = stage === PRODUCTION_STAGE;
    const website = yield* Website.Vite("Website", {
      assets: { headers: "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n" },
      // Lets Cloudflare keep pages (`src/lib/workers-cache.ts`), per deployed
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
      routes: isProduction ? [{ pattern: `${HOSTNAME}/*`, zoneId: SAAS_ZONE }] : undefined,
    }).pipe(protect(isProduction));
    if (isProduction) {
      const origin = yield* DNS.Record("SaasOrigin", {
        // The discard address: the route answers before it is ever asked.
        content: "100::",
        name: SAAS_ORIGIN,
        proxied: true,
        type: "AAAA",
        zoneId: SAAS_ZONE,
      });
      yield* CustomHostname.FallbackOrigin("SaasFallback", {
        origin: origin.name,
        zoneId: SAAS_ZONE,
      });
      yield* CustomHostname.CustomHostname("SaasHostname", {
        hostname: HOSTNAME,
        // Checked over HTTP once the CNAME is there. `katt.dev` allows this authority (CAA).
        ssl: { certificateAuthority: "lets_encrypt", method: "http", type: "dv" },
        zoneId: SAAS_ZONE,
      });
    }
    return { url: website.url };
  }),
);
