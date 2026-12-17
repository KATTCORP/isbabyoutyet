import { redactPersonalData } from "@workspace/sentry/personal-data";
import { initServerSentry, redactEvents } from "@workspace/sentry/server";

initServerSentry({
  // Every server log line goes to Sentry Logs too, without email addresses,
  // push endpoints or the keys in password-reset links.
  consoleLogs: { redact: redactPersonalData },
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});

// Errors and traces carry URLs and messages: the same is cut out of them.
redactEvents(redactPersonalData);
