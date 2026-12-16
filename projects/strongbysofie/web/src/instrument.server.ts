import { initServerSentry, redactEvents } from "@workspace/sentry/server";

import { redactSecrets } from "@/lib/redact-booking-token";

initServerSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// A booking's page has its key in its address, and an API key is a key
// too; neither ever reaches Sentry.
redactEvents(redactSecrets);
