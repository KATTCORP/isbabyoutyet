interface ImportMetaEnv {
  readonly VITE_CONVEX_SITE_URL: string;
  readonly VITE_CONVEX_URL: string;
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
  /**
   * The build the share images are drawn by: the commit on Vercel, a value
   * of the build's own elsewhere (`vite.config.ts`).
   */
  readonly VITE_SHARE_IMAGE_BUILD: string;
  readonly VITE_SITE_URL: string;
}
