import { createFileRoute, notFound } from "@tanstack/react-router";

import {
  CancelOrderOverlay,
  loadOrderToCancel,
} from "@/routes/_auth/studio/$studioId/-cancel-order";
import { isConvexId } from "@/lib/ids";
import { useRouteOverlay } from "@/lib/overlay-nav";

/** Cancel what's left of one of the client's orders, over their panel. */
export const Route = createFileRoute(
  "/_auth/studio/$studioId/clients/$customerId/orders/$orderId/cancel",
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
  // The client panel underneath stays; the dialog just doesn't open.
  notFoundComponent: () => null,
});

function CancelOrderPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const search = Route.useSearch();
  const overlay = useRouteOverlay({
    close: {
      params: { customerId: params.customerId, studioId: params.studioId },
      search,
      to: "/studio/$studioId/clients/$customerId",
    },
  });
  return <CancelOrderOverlay handle={data.order} overlay={overlay} studioId={params.studioId} />;
}
