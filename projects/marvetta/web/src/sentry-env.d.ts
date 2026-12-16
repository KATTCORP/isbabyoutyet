interface ImportMetaEnv {
  readonly VITE_SENTRY_DSN: string | undefined;
  readonly VITE_SENTRY_ENVIRONMENT: string | undefined;
  readonly VITE_SENTRY_RELEASE: string | undefined;
}

interface ImportMetaEnv {
  /** `"true"` on Vercel previews, which seed the test coaches (`deployVercel.ts`). */
  readonly VITE_HAS_DEMO_LOGIN: string | undefined;
}
