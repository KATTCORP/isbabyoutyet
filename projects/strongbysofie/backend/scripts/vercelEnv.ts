/**
 * What the Vercel build tasks (`deploy:vercel`, `configure:vercel`) read from
 * the environment. Each task works the plan out for itself, so neither has to
 * hand it to the other.
 */
import { Config, Effect, Option, Redacted, Schema } from "effect";
import { DEV_PERSONAL_DATA_KEY, personalDataKeyProblem } from "../src/personalDataCrypto";
import { planConvexDeploy } from "../src/previewDeploy";
import { PRODUCTION_SITE_URL } from "../src/site";
import { swishTargetProblem } from "../src/swish/target";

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

const ConvexRuntimeConfig = Config.all({
  BETTER_AUTH_SECRET: secret("BETTER_AUTH_SECRET"),
  EMAIL_FROM: Config.NonEmptyString("EMAIL_FROM"),
});

/**
 * Where Swish is and the merchant certificate to reach it with
 * (`src/swish/client.ts`): Swish's simulator (MSS) and its public test
 * certificate for Preview, the real API and Sofie's certificate for
 * Production. The certificate and key are PEM text (or base64 of it), not a
 * `.p12`: base64 of one is over Convex's 8 KB limit for a value.
 */
const SwishConfig = Config.all({
  SWISH_API_URL: Config.NonEmptyString("SWISH_API_URL"),
  SWISH_CERT_PEM: secret("SWISH_CERT_PEM"),
  SWISH_KEY_PEM: secret("SWISH_KEY_PEM"),
  // Public, but multi-line: PEM text, or base64 of it.
  SWISH_SERVER_CA_PEM: Config.NonEmptyString("SWISH_SERVER_CA_PEM"),
});

/**
 * The Vercel project's `SWISH_API_URL` would take, or fake, payments where
 * it must not (`swishTargetProblem`): production on the simulator or the
 * local fake, or a preview on the real API.
 *
 * @internal Exported for tests.
 */
export class SwishTargetError extends Schema.TaggedError<SwishTargetError>()("SwishTargetError", {
  message: Schema.String,
}) {}

/** Production's only: the key Resend sends with. */
const ResendConfig = Config.all({
  RESEND_API_KEY: secret("RESEND_API_KEY"),
});

/**
 * The Resend secrets only production gets. A preview sends through the fake
 * sender (`convex/fakeEmailSender.ts`), which needs neither, so a preview's
 * build never reads them, and `configure:vercel` removes them from a
 * preview deployment that has them from before.
 */
export const PRODUCTION_ONLY_ENV = ["RESEND_API_KEY", "RESEND_WEBHOOK_SECRET"] as const;

/**
 * The Vercel project's `PERSONAL_DATA_KEY` can't be used for this deployment.
 *
 * @internal Exported for tests.
 */
export class PersonalDataKeyError extends Schema.TaggedError<PersonalDataKeyError>()(
  "PersonalDataKeyError",
  { message: Schema.String },
) {}

/**
 * The key this deployment seals personnummer with (`personalDataCrypto.ts`).
 * Production must have its own in the Vercel project's `PERSONAL_DATA_KEY`:
 * a missing or malformed one, or the public development key, fails the build.
 * A preview uses the Vercel project's Preview value when there is one and
 * the development key otherwise, so previews work without any setup. Nothing
 * here ever makes up a key: one that changed could no longer open what the
 * old one sealed.
 */
const personalDataKey = Effect.fnUntraced(function* (isPreview: boolean) {
  const configured = yield* Config.option(secret("PERSONAL_DATA_KEY"));
  if (Option.isNone(configured)) {
    return isPreview
      ? Redacted.make(DEV_PERSONAL_DATA_KEY)
      : yield* new PersonalDataKeyError({
          message:
            "PERSONAL_DATA_KEY is not set for Production in the Vercel project. Make one with `openssl rand -base64 32`, keep a copy somewhere safe, and never change it once bookings exist.",
        });
  }
  const key = Redacted.value(configured.value);
  const problem =
    !isPreview && key.trim() === DEV_PERSONAL_DATA_KEY
      ? "PERSONAL_DATA_KEY is the public development key; production needs its own"
      : personalDataKeyProblem(key);
  if (problem !== null) {
    return yield* new PersonalDataKeyError({ message: problem });
  }
  return configured.value;
});

/**
 * The signing secret of the Resend webhook that points at production
 * (`scripts/setupResendWebhook.ts`). Optional: without it the webhook
 * endpoint answers `503` and delivery statuses stay at what each send
 * answered. `{}` when unset, so nothing is set on the deployment.
 */
const resendWebhookSecret = Effect.gen(function* () {
  const configured = yield* Config.option(secret("RESEND_WEBHOOK_SECRET"));
  return Option.match(configured, {
    onNone: () => ({}),
    onSome: (value) => ({ RESEND_WEBHOOK_SECRET: value }),
  });
});

/**
 * Set on the Convex deployment from the Vercel project's variables by
 * `configureVercel.ts`. `deployVercel.ts` reads them too, so a missing one
 * fails the build before anything is pushed, and so does a Swish target
 * that would take or fake payments where it must not ({@link
 * SwishTargetError}). `SITE_URL` and `VERCEL_ENV` come from the deployment
 * itself. The Resend secrets
 * ({@link PRODUCTION_ONLY_ENV}) are production's alone: a preview's build
 * never reads them, even when the Vercel project has them for Preview.
 */
export const convexRuntimeEnv = Effect.fnUntraced(function* (isPreview: boolean) {
  const runtime = yield* ConvexRuntimeConfig;
  const resend = isPreview ? {} : { ...(yield* ResendConfig), ...(yield* resendWebhookSecret) };
  const swish = yield* SwishConfig;
  const problem = swishTargetProblem({
    isProduction: !isPreview,
    swishApiUrl: swish.SWISH_API_URL,
  });
  if (problem !== null) {
    return yield* new SwishTargetError({ message: problem });
  }
  return {
    ...runtime,
    ...resend,
    ...swish,
    PERSONAL_DATA_KEY: yield* personalDataKey(isPreview),
  };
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
