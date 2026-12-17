import { initBrowserSentry, redactEvents } from "@workspace/sentry/browser";
import { redactPersonalData } from "@workspace/sentry/personal-data";

initBrowserSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// A password-reset link's key, an email address or a push endpoint never
// reaches Sentry from the browser either.
redactEvents(redactPersonalData);
