import { init, wrapFetchWithSentry } from "@sentry/tanstackstart-react";
import { serverInitOptions, type ServerSentryOptions } from "./serverInitOptions.js";

export function initServerSentry(opts: ServerSentryOptions) {
  const options = serverInitOptions(opts);
  if (options === null) {
    return;
  }
  init(options);
}

export { wrapFetchWithSentry };
