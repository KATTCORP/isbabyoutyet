interface ImportMetaEnv {
  readonly VITE_CONVEX_SITE_URL: string;
  readonly VITE_CONVEX_URL: string;
  /**
   * The demo admin's random password the login form fills in: a new one per
   * preview deploy, one per checkout locally. Unset on production.
   */
  readonly VITE_DEMO_PASSWORD: string | undefined;
  /** `"true"` where the backend has the demo admin (local, previews), else `"false"`. */
  readonly VITE_HAS_DEMO_LOGIN: string | undefined;
  /**
   * On a Vercel preview build, the branch and short commit it was built from
   * (or `""`); `undefined` on every other build. See `src/lib/preview-deployment.ts`.
   */
  readonly VITE_PREVIEW_DEPLOYMENT: string | undefined;
  readonly VITE_SENTRY_DSN: string | undefined;
  readonly VITE_SENTRY_ENVIRONMENT: string | undefined;
  readonly VITE_SENTRY_RELEASE: string | undefined;
  readonly VITE_SITE_URL: string;
}
