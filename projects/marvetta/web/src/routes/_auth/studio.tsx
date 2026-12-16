import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { StudioView } from "@/components/studio-view";
import { signOutThenGo } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_auth/studio")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
    });
    return handles;
  },
  head: () => ({
    meta: [{ title: m.studio_meta_title() }],
  }),
  component: StudioPage,
});

function StudioPage() {
  const handles = Route.useLoaderData();
  const context = Route.useRouteContext();
  const router = useRouter();
  const [meThenable] = useQuery(convexQuery(api.profile.get), handles.me);
  const me = use(meThenable);
  const [signingOut, startSignOut] = useTransition();

  return (
    <StudioView
      email={me?.email ?? ""}
      name={me?.name ?? ""}
      onSignOut={() => {
        startSignOut(async () => {
          await signOutThenGo({
            convexClient: context.convexClient,
            navigate: () => router.navigate({ replace: true, to: "/" }),
            queryClient: context.queryClient,
          }).catch((error) => {
            toast.error(error instanceof Error ? error.message : m.sign_out_failed());
          });
        });
      }}
      signingOut={signingOut}
    />
  );
}
