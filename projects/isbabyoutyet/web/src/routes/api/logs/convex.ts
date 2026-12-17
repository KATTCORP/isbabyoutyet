import { createFileRoute } from "@tanstack/react-router";
import { handleConvexLogStream, sentryLogSink } from "@workspace/sentry/convex-log-stream";
import { redactPersonalData } from "@workspace/sentry/personal-data";

/**
 * Production Convex's webhook log stream posts its `console` lines here,
 * signed with `CONVEX_LOG_STREAM_SECRET`, and they go on to Sentry Logs
 * with email addresses, push endpoints and reset keys cut out
 * (`pnpm setup:log-stream` in the backend sets the stream up).
 */
export const Route = createFileRoute("/api/logs/convex")({
  server: {
    handlers: {
      ANY: async (opts) =>
        await handleConvexLogStream(opts.request, {
          redact: redactPersonalData,
          secret: process.env.CONVEX_LOG_STREAM_SECRET,
          sink: sentryLogSink,
        }),
    },
  },
});
