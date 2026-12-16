import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { useMutation } from "convex/react";
import { use } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { WelcomeDialogView } from "@/components/manage/welcome-dialog";
import { useRouteOverlay } from "@/lib/overlay-nav";
import { studioPageAddress } from "@/lib/site";
import { withStudioErrors } from "@/lib/studio-errors";
import { m } from "@/paraglide/messages";

/**
 * The last step of onboarding, over the new studio's overview: the studio
 * is live at its placeholder id, and the coach can claim a handle (the one
 * suggested from its name, or their own) with a live availability check.
 */
export const Route = createFileRoute("/_auth/studio/$studioId/_overview/welcome")({
  validateSearch: z.object({ handle: z.coerce.string().default("") }),
  loaderDeps: (opts) => ({ handle: opts.search.handle }),
  loader: async (opts) => {
    const studioId = opts.params.studioId;
    const [handles] = await load(opts.context.queryClient, {
      check: swr(convexQuery(api.studios.checkHandle), { handle: opts.deps.handle, studioId }),
      settings: swr(convexQuery(api.studios.settings), { studioId }),
    });
    return { ...handles, handle: opts.deps.handle };
  },
  component: WelcomePage,
});

function WelcomePage() {
  const data = Route.useLoaderData();
  const params = Route.useParams();
  const navigate = Route.useNavigate();
  const overlay = useRouteOverlay({
    close: { params: { studioId: params.studioId }, to: "/studio/$studioId" },
  });
  const [checkThenable] = useQuery(convexQuery(api.studios.checkHandle), data.check);
  const [settingsThenable] = useQuery(convexQuery(api.studios.settings), data.settings);
  const settings = use(settingsThenable);
  const claimHandle = useMutation(api.studios.claimHandle);

  return (
    <WelcomeDialogView
      check={use(checkThenable)}
      checkedHandle={data.handle}
      onHandleChange={(handle) => {
        // Only the URL's check changes: the unsaved field must not trip the leave guard.
        void navigate({
          ignoreBlocker: true,
          replace: true,
          resetScroll: false,
          search: { handle },
        });
      }}
      onSubmit={async (handle) => {
        const claimed = await withStudioErrors(() =>
          claimHandle({ handle, studioId: params.studioId }),
        );
        toast.success(m.handle_claimed({ address: studioPageAddress(claimed.handle) }));
        overlay.close();
      }}
      overlay={overlay}
      settings={settings}
    />
  );
}
