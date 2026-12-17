import { initServerSentry } from "@workspace/sentry/server";

initServerSentry({
  // Logs stay in Vercel's log; Strong by Sofie sends them to Sentry too.
  consoleLogs: null,
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: process.env.VERCEL_ENV ?? import.meta.env.MODE,
  release: import.meta.env.VITE_SENTRY_RELEASE,
});
