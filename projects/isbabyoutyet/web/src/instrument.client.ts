import { initBrowserSentry, redactEvents } from "@workspace/sentry/browser";

import { redactSecrets } from "@/lib/redact-sentry";

initBrowserSentry({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// A password-reset link's key, an email address, a push endpoint or a baby's
// name in `/baby/<publicId>` (transaction names, URLs, navigation
// breadcrumbs) never reaches Sentry from the browser either.
redactEvents(redactSecrets);
