/** What the Vercel build task (`deploy:vercel`) reads from the environment. */
import { Config, Effect } from "effect";
import { planConvexDeploy } from "../src/previewDeploy";

/** https://vercel.com/docs/environment-variables/system-environment-variables */
const VercelConfig = Config.all({
  branchUrl: Config.NonEmptyString("VERCEL_BRANCH_URL"),
  env: Config.Literals(["production", "preview"], "VERCEL_ENV"),
  gitRef: Config.NonEmptyString("VERCEL_GIT_COMMIT_REF"),
  productionUrl: Config.NonEmptyString("VERCEL_PROJECT_PRODUCTION_URL"),
});

/** Which Convex deployment this Vercel build targets, and the URL the site is served from. */
export const vercelDeployment = Effect.gen(function* () {
  const vercel = yield* VercelConfig;
  const isPreview = vercel.env === "preview";
  return {
    isPreview,
    plan: planConvexDeploy({ gitRef: vercel.gitRef, vercelEnv: vercel.env }),
    siteUrl: `https://${isPreview ? vercel.branchUrl : vercel.productionUrl}`,
  };
});
