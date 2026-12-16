interface ImportMetaEnv {
  readonly VITE_CONVEX_SITE_URL: string;
  readonly VITE_CONVEX_URL: string;
  /** `"true"` where the backend has the demo admin (local, previews), else `"false"`. */
  readonly VITE_HAS_DEMO_LOGIN: string | undefined;
  readonly VITE_SENTRY_DSN: string | undefined;
  readonly VITE_SENTRY_ENVIRONMENT: string | undefined;
  readonly VITE_SENTRY_RELEASE: string | undefined;
  readonly VITE_SITE_URL: string;
}
