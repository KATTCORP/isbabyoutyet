import { createFileRoute, notFound } from "@tanstack/react-router";

import {
  CancelOrderOverlay,
  loadOrderToCancel,
} from "@/routes/_auth/studio/$studioId/-cancel-order";
import { isConvexId } from "@/lib/ids";
import { useRouteOverlay } from "@/lib/overlay-nav";

/** Cancel the rest of a course booking, over the session's panel. */
export const Route = createFileRoute(
  "/_auth/studio/$studioId/schedule/$sessionId/orders/$orderId/cancel",
)({
  params: {
    parse: (params) => {
      if (!isConvexId<"orders">(params.orderId)) {
        throw notFound();
      }
      return { orderId: params.orderId };
    },
    stringify: (params) => ({ orderId: params.orderId }),
  },
  loader: async (opts) => ({
    order: await loadOrderToCancel(opts.context.queryClient, {
      orderId: opts.params.orderId,
      studioId: opts.params.studioId,
    }),
  }),
  component: CancelOrderPage,
  // The panel underneath still shows the session; the dialog just doesn't open.
  notFoundComponent: () => null,
});

function CancelOrderPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: {
      params: { sessionId: params.sessionId, studioId: params.studioId },
      search,
      to: "/studio/$studioId/schedule/$sessionId",
    },
  });
  return <CancelOrderOverlay handle={data.order} overlay={overlay} studioId={params.studioId} />;
}
