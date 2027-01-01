interface ImportMetaEnv {
  /** `true` in the build for Cloudflare Workers (`vite.config.ts`). Unset in tests. */
  readonly VITE_ON_WORKERS: boolean | undefined;
  readonly VITE_SENTRY_DSN: string | undefined;
  readonly VITE_SENTRY_ENVIRONMENT: string | undefined;
  readonly VITE_SENTRY_RELEASE: string | undefined;
}
