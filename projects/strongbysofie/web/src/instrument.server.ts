import { initServerSentry, redactEvents } from "@workspace/sentry/server";

import { redactBookingTokens } from "@/lib/redact-booking-token";

initServerSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// A booking's page has its key in its address; it never reaches Sentry.
redactEvents(redactBookingTokens);
