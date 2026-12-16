/**
 * "Cancel the rest" of an order, shared by the two places a coach looks for
 * it: a course booking on a session's roster, and the client panel's
 * orders. Each route loads the order with `loadOrderToCancel` and renders
 * `CancelOrderOverlay` over its panel.
 */
import { load, swr, useQuery } from "@raf-query/react";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import type { Id } from "@marvetta/backend/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";

import { CancelOrderDialogView } from "@/components/manage/schedule/cancel-dialogs";
import { formatMoney } from "@/lib/format";
import { notFoundIfMissing } from "@/lib/not-found";
import { minuteNow } from "@/lib/now";
import type { OverlayControl } from "@/lib/overlay-nav";
import type { AppQueryClient } from "@/lib/query-client";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/** For a route loader: the order (a 404 when it isn't this studio's). */
export async function loadOrderToCancel(
  queryClient: AppQueryClient,
  args: { orderId: Id<"orders">; studioId: Id<"studios"> },
) {
  const [handles] = await load(queryClient, {
    order: swr(convexQuery(api.roster.orderToCancel), { ...args, now: minuteNow() }),
  }).catch(notFoundIfMissing);
  return handles.order;
}

export type OrderHandle = Awaited<ReturnType<typeof loadOrderToCancel>>;

export function CancelOrderOverlay(props: {
  handle: OrderHandle;
  overlay: OverlayControl;
  studioId: Id<"studios">;
}) {
  const [orderThenable] = useQuery(convexQuery(api.roster.orderToCancel), props.handle);
  const detail = use(orderThenable);
  const cancelOrder = useMutation(api.roster.cancelOrder);
  return (
    <CancelOrderDialogView
      detail={detail}
      onSubmit={async (refund) => {
        const result = await withStudioErrors(() =>
          cancelOrder({ orderId: detail.order._id, refund, studioId: props.studioId }),
        );
        toast.success(
          result.refundedOre > 0
            ? m.order_cancelled_refund({
                amount: formatMoney({ currency: detail.order.currency, ore: result.refundedOre }),
                count: result.cancelledBookings,
              })
            : m.order_cancelled({ count: result.cancelledBookings }),
        );
        props.overlay.close();
      }}
      overlay={props.overlay}
    />
  );
}
