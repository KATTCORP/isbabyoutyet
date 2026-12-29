import { consoleLoggingIntegration, init, wrapFetchWithSentry } from "@sentry/tanstackstart-react";
import { sentryInitOptions, type SentryRuntimeOptions } from "./initOptions.js";
import { redactStrings } from "./redact.js";

/** What the server SDK is started with: the shared fields, and whether logs go to Sentry too. */
export type ServerSentryOptions = SentryRuntimeOptions & {
  /**
   * Send the server's `console` output (`log`, `info`, `warn`, `error`, …) to
   * Sentry Logs, redacted like everything else. `false` keeps it out of
   * Sentry: it stays in the host's own log.
   */
  readonly consoleLogs: boolean;
};

type ServerInitOptions = NonNullable<Parameters<typeof init>[0]>;

/**
 * `Sentry.init` options for the server, or `null` without a DSN.
 *
 * @internal exported for tests
 */
export function serverInitOptions(opts: ServerSentryOptions): ServerInitOptions | null {
  const options = sentryInitOptions(opts);
  if (options === null) {
    return null;
  }
  return {
    ...options,
    beforeSendLog: (log) =>
      // The Vercel runtime sets these off, not the app, and Node prints them at error level.
      /^\(node:\d+\) ExperimentalWarning: /.test(log.message)
        ? null
        : // Here too, not only in the envelope: after this the SDK makes objects in a log one text.
          redactStrings(log, opts.redact),
    integrations: [
      ...options.integrations,
      ...(opts.consoleLogs ? [consoleLoggingIntegration()] : []),
    ],
  };
}

export function initServerSentry(opts: ServerSentryOptions) {
  const options = serverInitOptions(opts);
  if (options === null) {
    return;
  }
  init(options);
}

export { wrapFetchWithSentry };
