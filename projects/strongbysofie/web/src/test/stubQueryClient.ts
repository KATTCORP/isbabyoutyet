import { removeAll } from "@raf-query/react";
import { subscribingReader } from "@workspace/convex-query";
import { makeTestConvexClient } from "@workspace/convex-query/testing";
import { makeAsyncResource } from "@strongbysofie/backend/convex/test.resource";

import { makeQueryClient } from "@/lib/query-client";

type QueryRunner = Parameters<typeof makeTestConvexClient>[0];

/**
 * A browser raf-query client whose Convex reads go to `run`, for unit tests
 * of loaders and guards that only need a query or two answered.
 */
export function stubQueryClientResource(run: QueryRunner) {
  const backend = makeTestConvexClient(run);
  const queryClient = makeQueryClient({
    isServer: false,
    live: null,
    reader: subscribingReader(backend.client),
  });
  return makeAsyncResource({ backend, queryClient }, async () => {
    removeAll(queryClient);
  });
}
