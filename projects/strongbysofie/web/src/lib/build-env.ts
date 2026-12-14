/**
 * Every variable a production build of the site needs. `vite build` checks
 * them before it bundles anything (see `vite.config.ts`), so a deploy with a
 * missing or malformed variable fails at the start of the build and names it,
 * instead of shipping a site that breaks at runtime.
 *
 * On Vercel, `VITE_CONVEX_URL`, `VITE_CONVEX_SITE_URL`, `VITE_HAS_DEMO_LOGIN`
 * and `VITE_SITE_URL` come from `.env.production.local`, which the backend's
 * `deploy:vercel` writes before the web build. The Sentry variables are set on the Vercel project.
 *
 * No `@/` imports: `vite.config.ts` loads this module.
 */
import { z } from "zod";

const buildEnvSchema = z.object({
  /** Uploads source maps to Sentry. */
  SENTRY_AUTH_TOKEN: z.string().min(1),
  /** The Convex deployment's HTTP actions, which `/api/auth/*` proxies to. */
  VITE_CONVEX_SITE_URL: z.url(),
  /** The Convex deployment the site talks to. */
  VITE_CONVEX_URL: z.url(),
  /**
   * `"true"` on previews, whose backend has the demo admin, so the login form
   * fills it in; `"false"` on production. Required, so a build can't leave
   * it out by mistake.
   */
  VITE_HAS_DEMO_LOGIN: z.enum(["true", "false"]),
  /** The `personal-strongbysofie` Sentry project's DSN. */
  VITE_SENTRY_DSN: z.url(),
  /** Where this build is served, for canonical and Open Graph URLs. */
  VITE_SITE_URL: z.url(),
});

export type BuildEnv = z.infer<typeof buildEnvSchema>;

/** Thrown when a production build is missing a variable it needs. */
export class BuildEnvError extends Error {
  override name = "BuildEnvError";
}

/** Parses the build environment, or throws a {@link BuildEnvError} naming every bad variable. */
export function parseBuildEnv(env: Record<string, string | undefined>): BuildEnv {
  const result = buildEnvSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join(".");
    return env[name] === undefined || env[name] === ""
      ? `  - ${name}: missing`
      : `  - ${name}: ${issue.message}`;
  });
  throw new BuildEnvError(
    ["The production build needs these environment variables:", ...problems].join("\n"),
  );
}
