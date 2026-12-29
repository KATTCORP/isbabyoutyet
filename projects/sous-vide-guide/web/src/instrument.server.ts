import { redactPersonalData } from "@workspace/sentry/personal-data";
import { initServerSentry } from "@workspace/sentry/server";

initServerSentry({
  // Every server log line goes to Sentry Logs too.
  consoleLogs: true,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment:
    process.env.VERCEL_ENV ?? import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
  // Errors, traces and logs go without email addresses or other personal data.
  redact: redactPersonalData,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
