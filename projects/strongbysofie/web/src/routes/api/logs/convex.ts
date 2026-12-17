import { createFileRoute } from "@tanstack/react-router";
import { handleConvexLogStream, sentryLogSink } from "@workspace/sentry/convex-log-stream";

import { redactSecrets } from "@/lib/redact-booking-token";

/**
 * Production Convex's webhook log stream posts its `console` lines here,
 * signed with `CONVEX_LOG_STREAM_SECRET`, and they go on to Sentry Logs
 * with the same secrets and personal data cut out as the server's own
 * logs (`pnpm setup:log-stream` in the backend sets the stream up).
 */
export const Route = createFileRoute("/api/logs/convex")({
  server: {
    handlers: {
      ANY: async (opts) =>
        await handleConvexLogStream(opts.request, {
          redact: redactSecrets,
          secret: process.env.CONVEX_LOG_STREAM_SECRET,
          sink: sentryLogSink,
        }),
    },
  },
});
