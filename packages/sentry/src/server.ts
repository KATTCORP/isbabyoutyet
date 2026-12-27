import { consoleLoggingIntegration, init, wrapFetchWithSentry } from "@sentry/tanstackstart-react";
import { sentryInitOptions, type SentryRuntimeOptions } from "./initOptions.js";
import { redactStrings, type Redact } from "./redact.js";

/** What the server SDK is started with: the shared fields, and whether logs go to Sentry too. */
export type ServerSentryOptions = SentryRuntimeOptions & {
  /**
   * Send the server's `console` output (`log`, `info`, `warn`, `error`, …) to
   * Sentry Logs, each string in a line (its message and attributes) run
   * through `redact` first, like {@link redactEvents} does for errors and
   * transactions. `null` keeps logs out of Sentry: they stay in the host's
   * own log.
   */
  readonly consoleLogs: { readonly redact: Redact } | null;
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
  const consoleLogs = opts.consoleLogs;
  if (consoleLogs === null) {
    return options;
  }
  return {
    ...options,
    beforeSendLog: (log) =>
      // The Vercel runtime sets these off, not the app, and Node prints them at error level.
      /^\(node:\d+\) ExperimentalWarning: /.test(log.message)
        ? null
        : redactStrings(log, consoleLogs.redact),
    // An array adds to the SDK's default integrations.
    integrations: [consoleLoggingIntegration()],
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

export { redactEvents } from "./redact.js";
