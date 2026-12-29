import { initBrowserSentry } from "@workspace/sentry/browser";
import { redactPersonalData } from "@workspace/sentry/personal-data";

initBrowserSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  redact: redactPersonalData,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
