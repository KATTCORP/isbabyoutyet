import { initBrowserSentry, redactEvents } from "@workspace/sentry/browser";

import { redactBookingTokens } from "@/lib/redact-booking-token";

initBrowserSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// A booking's page has its key in its address; it never reaches Sentry.
redactEvents(redactBookingTokens);
