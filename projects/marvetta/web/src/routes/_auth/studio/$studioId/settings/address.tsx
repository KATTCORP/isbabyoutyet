import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AddressView } from "@/components/manage/settings/address-view";
import { studioPageAddress } from "@/lib/site";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/**
 * Settings → Address. The handle being typed lives in `?handle=`, so the
 * loader checks exactly what is in the box (as the welcome step does).
 */
export const Route = createFileRoute("/_auth/studio/$studioId/settings/address")({
  // Absent (`undefined`) until the coach types; then whatever is in the box,
  // empty included. A number-looking handle arrives parsed as a number.
  validateSearch: z.object({
    handle: z
      .union([z.string(), z.number()])
      .optional()
      .transform((value) => (value === undefined ? undefined : String(value))),
  }),
  loaderDeps: (opts) => ({ handle: opts.search.handle }),
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles, data] = await load(opts.context.queryClient, {
      check: swr(convexQuery(api.studios.checkHandle), {
        handle: opts.deps.handle ?? "",
        studioId,
      }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    });
    // A studio without a handle starts from the one suggested from its name.
    // This needs the settings' answer, so it is a second round (once).
    const suggested = data.settings.suggestedHandle;
    if (opts.deps.handle === undefined && suggested) {
      throw redirect({
        params: { studioId },
        replace: true,
        search: { handle: suggested },
        to: "/studio/$studioId/settings/address",
      });
    }
    return { ...handles, handle: opts.deps.handle ?? "" };
  },
  component: AddressPage,
});

function AddressPage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const navigate = Route.useNavigate();
  const [checkThenable] = useQuery(convexQuery(api.studios.checkHandle), data.check);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const claimHandle = useMutation(api.studios.claimHandle);

  return (
    <AddressView
      check={use(checkThenable)}
      checkedHandle={data.handle}
      onClaim={async (handle) => {
        const claimed = await withStudioErrors(() =>
          claimHandle({ handle, studioId: params.studioId }),
        );
        toast.success(m.handle_claimed({ address: studioPageAddress(claimed.handle) }));
      }}
      onHandleChange={(handle) => {
        void navigate({
          ignoreBlocker: true,
          replace: true,
          resetScroll: false,
          search: { handle },
        });
      }}
      settings={use(settingsThenable)}
    />
  );
}
