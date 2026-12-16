import { useQuery } from "@raf-query/react";
import { createFileRoute, getRouteApi, useNavigate } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { CANCEL_PROBLEMS, CancelBookingDialogView } from "@/components/site/booking-view";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { lenient } from "@/lib/search-params";
import { studioErrorCode } from "@/lib/studio-errors";
import { found, useStudioSite } from "@/lib/studio-page";
import { m } from "@/paraglide/messages";

const searchSchema = z.object({
  problem: lenient(z.enum(CANCEL_PROBLEMS)),
});

const bookingRoute = getRouteApi("/$handle/booking/$token");

/** "Cancel this booking?" over the booking link; a refusal is explained in place (`?problem=`). */
export const Route = createFileRoute("/$handle/booking/$token/cancel")({
  validateSearch: searchSchema,
  component: CancelPage,
});

function CancelPage() {
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const site = useStudioSite();
  const bookingData = bookingRoute.useLoaderData();
  const [bookingThenable] = useQuery(convexQuery(api.booking.byToken), bookingData.booking);
  const view = found(use(bookingThenable));
  const overlay = useRouteOverlay({
    close: { params, search: {}, to: "/$handle/booking/$token" },
  });
  const cancel = useMutation(api.booking.cancel);
  const locale = site.locale;

  return (
    <CancelBookingDialogView
      locale={locale}
      onConfirm={async () => {
        try {
          await cancel({ token: params.token });
        } catch (error) {
          const problem = CANCEL_PROBLEMS.find((code) => code === studioErrorCode(error));
          if (!problem) {
            throw new Error(m.form_submit_failed({}, { locale }), { cause: error });
          }
          await navigate({ replace: true, resetScroll: false, search: { problem }, to: "." });
          return;
        }
        toast.success(m.site_cancel_done({}, { locale }));
        overlay.close();
      }}
      overlay={overlay}
      problem={search.problem ?? null}
      view={view}
    />
  );
}
