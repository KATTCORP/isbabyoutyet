/**
 * `./server` on Cloudflare Workers, picked by the `workerd` export condition.
 * It exports the same functions, so an app's `server.ts` runs on both hosts.
 *
 * The Node SDK behind `./server.ts` can't start there: its `init` sets a
 * timer while the module loads, which Workers refuse. Nor would it get to send
 * anything, since a Worker is frozen once it has answered. `withSentry` starts
 * a client inside the request and sends its events in `waitUntil`.
 */
import { withSentry } from "@sentry/cloudflare";
import { wrapFetchWithSentry as wrapFetchWithStartSentry } from "@sentry/tanstackstart-react";
import { waitUntil } from "cloudflare:workers";
import {
  serverInitOptions,
  type ServerInitOptions,
  type ServerSentryOptions,
} from "./serverInitOptions.js";

type ServerEntry = Parameters<typeof wrapFetchWithStartSentry>[0];

/** What `withSentry` hands a Worker's `fetch`. */
type WorkerFetchArgs = [
  request: Request,
  env: Record<string, never>,
  ctx: { waitUntil: typeof waitUntil },
];

let options: ServerInitOptions | null = null;

export function initServerSentry(opts: ServerSentryOptions) {
  options = serverInitOptions(opts);
}

export function wrapFetchWithSentry(entry: ServerEntry): ServerEntry {
  const start = wrapFetchWithStartSentry(entry);
  if (options === null) {
    return start;
  }
  const startOptions = options;
  return {
    fetch: async (request, opts) => {
      const handler = withSentry(() => startOptions, {
        fetch: async (..._args: WorkerFetchArgs) => await start.fetch(request, opts),
      });
      return await handler.fetch(request, {}, { waitUntil });
    },
  };
}
