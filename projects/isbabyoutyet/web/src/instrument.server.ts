import { initServerSentry, redactEvents } from "@workspace/sentry/server";

import { redactSecrets } from "@/lib/redact-sentry";

initServerSentry({
  // Every server log line goes to Sentry Logs too, without email addresses,
  // push endpoints, the keys in password-reset links or babies' names in
  // `/baby/<publicId>`.
  consoleLogs: { redact: redactSecrets },
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// Errors and traces carry URLs and messages: the same is cut out of them.
redactEvents(redactSecrets);
