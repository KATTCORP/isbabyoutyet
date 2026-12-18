import { bindQueryOptions, createQueryClient, recommended } from "@raf-query/react";
import type { ConvexReader, ConvexWatchClient } from "@workspace/convex-query";
import { convex } from "@workspace/convex-query";

/**
 * The app's raf-query client. Convex queries read through `reader` (the
 * request's authenticated HTTP snapshot on the server, the subscribing
 * websocket client in the browser), and `live`, in the browser, keeps every
 * cached Convex entry subscribed while a provider has the client mounted.
 * `recommended()` adds retries and refetching stale queries on focus and
 * reconnect; Convex queries opt out of both (`retry: false`, never stale).
 *
 * Copied from Is Baby Out Yet?. Routes read Convex queries (`convexQuery`
 * factories); the app's own queries are built with {@link queryOptions}.
 */
export function makeQueryClient(opts: {
  isServer: boolean;
  /** Browser only: the subscribing client that keeps Convex entries live. */
  live: ConvexWatchClient | null;
  reader: ConvexReader;
}) {
  return createQueryClient({
    isServer: opts.isServer,
    plugins: [...recommended(), convex({ live: opts.live, reader: opts.reader })],
  });
}

/** The app's query client: what loaders, the router context and tests pass around. */
export type AppQueryClient = ReturnType<typeof makeQueryClient>;

/** The builder of the app's own queries (not Convex's): `queryOptions({ queryKey, queryFn })`. */
export const queryOptions = bindQueryOptions<typeof makeQueryClient>();
