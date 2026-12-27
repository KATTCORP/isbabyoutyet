import {
  addIntegration,
  captureException,
  getClient,
  init,
  tanstackRouterBrowserTracingIntegration,
} from "@sentry/tanstackstart-react";
import type { ErrorInfo } from "react";
import { sentryInitOptions, type SentryRuntimeOptions } from "./initOptions.js";

export function initBrowserSentry(opts: SentryRuntimeOptions) {
  const options = sentryInitOptions(opts);
  if (options === null) {
    return;
  }
  init({
    ...options,
    // Not our code. Sentry tests each pattern against the message alone, and as "Type: message".
    ignoreErrors: [
      // Snapchat's in-app browser injects a script that looks for its (misspelt) bridge.
      /^ReferenceError: Can't find variable: SCDynimacBridge$/,
      // A Safari browser extension.
      /^Error: Invalid call to runtime\.sendMessage\(\)\. Tab not found\.$/,
    ],
  });
}

export function addRouterTracing(
  router: Parameters<typeof tanstackRouterBrowserTracingIntegration>[0],
) {
  if (router.isServer || getClient() === undefined) {
    return;
  }
  addIntegration(tanstackRouterBrowserTracingIntegration(router));
}

/** Router `defaultOnCatch`. Errors caught by the router's own boundary are not automatic. */
export function reportRouterError(cause: unknown, _errorInfo: ErrorInfo) {
  captureError(cause);
}

/**
 * Report an error the app caught itself, so it never reaches Sentry's global
 * handlers: for example a form's unexpected submit error, which the app
 * shows as a toast.
 */
export function captureError(cause: unknown) {
  if (getClient() === undefined) {
    return;
  }
  captureException(cause);
}

export { redactEvents } from "./redact.js";
