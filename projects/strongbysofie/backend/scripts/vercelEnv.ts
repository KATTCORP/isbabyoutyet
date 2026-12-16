/**
 * What the Vercel build tasks (`deploy:vercel`, `configure:vercel`) read from
 * the environment. Each task works the plan out for itself, so neither has to
 * hand it to the other.
 */
import { Config, Effect, Schema } from "effect";
import { planConvexDeploy } from "../src/previewDeploy";
import { PRODUCTION_SITE_URL } from "../src/site";

/** https://vercel.com/docs/environment-variables/system-environment-variables */
const VercelConfig = Config.all({
  branchUrl: Config.NonEmptyString("VERCEL_BRANCH_URL"),
  env: Config.Literals(["production", "preview"], "VERCEL_ENV"),
  gitRef: Config.NonEmptyString("VERCEL_GIT_COMMIT_REF"),
});

const secret = (name: string) => Config.schema(Schema.Redacted(Schema.NonEmptyString), name);

/**
 * Vercel project variables every build that pushes the backend needs. The
 * Convex CLI reads `CONVEX_DEPLOY_KEY` itself; it is checked here so the
 * failure names it.
 */
export const DeployConfig = Config.all({
  CONVEX_DEPLOY_KEY: secret("CONVEX_DEPLOY_KEY"),
});

/**
 * Set on the Convex deployment from the Vercel project's variables by
 * `configureVercel.ts`. `deployVercel.ts` reads them too, so a missing one
 * fails the build before anything is pushed. `SITE_URL` and `VERCEL_ENV`
 * come from the deployment itself.
 */
export const ConvexRuntimeConfig = Config.all({
  BETTER_AUTH_SECRET: secret("BETTER_AUTH_SECRET"),
  EMAIL_FROM: Config.NonEmptyString("EMAIL_FROM"),
  RESEND_API_KEY: secret("RESEND_API_KEY"),
});

/** Which Convex deployment this Vercel build targets, and the URL the site is served from. */
export const vercelDeployment = Effect.gen(function* () {
  const vercel = yield* VercelConfig;
  const isPreview = vercel.env === "preview";
  return {
    isPreview,
    plan: planConvexDeploy({ gitRef: vercel.gitRef, vercelEnv: vercel.env }),
    // A preview lives at its branch URL; production at the one address in `site.ts`.
    siteUrl: isPreview ? `https://${vercel.branchUrl}` : PRODUCTION_SITE_URL,
  };
});
