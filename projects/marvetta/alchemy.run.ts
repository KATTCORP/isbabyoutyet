/**
 * Deploys the placeholder page to Cloudflare: `public/` as static files, no
 * script. Stages work as in Sous Vide Guide's `alchemy.run.ts`.
 */
import { providers, state, Worker } from "@alchemy.run/cloudflare";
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
        directory: `${import.meta.dirname}/web/public`,
        // Search engines should only know marvetta.com. Cloudflare adds this to previews itself.
        headers: "https://:worker.:account.workers.dev/*\n  X-Robots-Tag: noindex\n",
      },
      name: isProduction ? "marvetta" : undefined,
      preview: isProduction
        ? undefined
        : { name: stage, of: yield* Worker.ref("Website", { stage: PRODUCTION_STAGE }) },
    }).pipe(protect(isProduction));
    return { url: website.url };
  }),
);
