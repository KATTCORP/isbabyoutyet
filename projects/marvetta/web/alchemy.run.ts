/**
 * Deploys the placeholder page to Cloudflare: `public/` as static files, no
 * script. Stages work as in Sous Vide Guide's `alchemy.run.ts`. Production
 * serves marvetta.com.
 */
import { providers, Ruleset, state, Worker, Zone } from "@alchemy.run/cloudflare";
import { Stack } from "alchemy";
import { protect } from "alchemy/RemovalPolicy";
import { Stage } from "alchemy/Stage";
import { Effect } from "effect";

const PRODUCTION_STAGE = "prod";

export default Stack(
  "marvetta",
  { providers: providers(), state: state() },
  Effect.gen(function* () {
    const stage = yield* Stage;
    const isProduction = stage === PRODUCTION_STAGE;
    const website = yield* Worker("Website", {
      assets: {
        directory: "./public",
        // Search engines should only know marvetta.com. Cloudflare adds this to previews itself.
        headers: "https://marvetta.alexander-8bb.workers.dev/*\n  X-Robots-Tag: noindex\n",
      },
      // `www` is here for its DNS record and certificate; the rule below redirects it.
      domain: isProduction ? { aliases: ["www.marvetta.com"], name: "marvetta.com" } : undefined,
      name: isProduction ? "marvetta" : undefined,
      preview: isProduction
        ? undefined
        : { name: stage, of: yield* Worker.ref("Website", { stage: PRODUCTION_STAGE }) },
    }).pipe(protect(isProduction));
    if (isProduction) {
      // Alchemy's own `domain.redirects` answers 301; this keeps Vercel's 308.
      yield* Ruleset.Ruleset("Redirects", {
        phase: "http_request_dynamic_redirect",
        rules: [
          {
            action: "redirect",
            actionParameters: {
              fromValue: {
                preserveQueryString: true,
                statusCode: 308,
                targetUrl: {
                  expression: 'concat("https://marvetta.com", http.request.uri.path)',
                },
              },
            },
            description: "www.marvetta.com to marvetta.com",
            expression: 'http.host eq "www.marvetta.com"',
          },
        ],
        zone: Zone.Zone.lookup({ name: "marvetta.com" }),
      });
    }
    return { url: website.url };
  }),
);
