import { redactPersonalData } from "@workspace/sentry/personal-data";
import { initServerSentry } from "@workspace/sentry/server";

initServerSentry({
  // Every server log line goes to Sentry Logs too, without email addresses
  // or other personal data.
  consoleLogs: { redact: redactPersonalData },
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
