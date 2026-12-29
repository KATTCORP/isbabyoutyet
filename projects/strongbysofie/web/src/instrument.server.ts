import { initServerSentry } from "@workspace/sentry/server";

import { redactSecrets } from "@/lib/redact-booking-token";

initServerSentry({
  // Every server log line goes to Sentry Logs too.
  consoleLogs: true,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  // A booking's page has its key in its address, and an API key is a key
  // too; neither ever reaches Sentry.
  redact: redactSecrets,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
