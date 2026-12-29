import { initServerSentry } from "@workspace/sentry/server";

import { redactSecrets } from "@/lib/redact-sentry";

initServerSentry({
  // Every server log line goes to Sentry Logs too.
  consoleLogs: true,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment:
    process.env.VERCEL_ENV ?? import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  // Errors, traces and logs go without email addresses, push endpoints, the
  // keys in password-reset links or babies' names in `/baby/<publicId>`.
  redact: redactSecrets,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
