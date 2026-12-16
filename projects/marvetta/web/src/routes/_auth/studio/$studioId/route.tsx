import { load, removeOne, swr, useQuery } from "@raf-query/react";
import { createFileRoute, notFound, Outlet, useRouter } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { StudioShellView } from "@/components/manage/studio-shell";
import type { ShellStudio } from "@/components/manage/studio-shell";
import { signOutThenGo } from "@/lib/auth-client";
import { isConvexId } from "@/lib/ids";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { m } from "@/paraglide/messages";

/**
 * One studio's screens, at its Convex id: stable across handle renames,
 * private to its owner, and what every owner query takes, so the child
 * routes' loaders start beside this one instead of after a slug lookup.
 */
export const Route = createFileRoute("/_auth/studio/$studioId")({
  params: {
    parse: (params) => {
      if (!isConvexId<"studios">(params.studioId)) {
        throw notFound();
      }
      return { studioId: params.studioId };
    },
    stringify: (params) => ({ studioId: params.studioId }),
  },
  loader: async (opts) => {
    const queryClient = opts.context.queryClient;
    const [handles, data] = await load(queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
      mine: swr(convexQuery(api.studios.mine), {}),
    });
    if (data.mine.some((row) => row.studio._id === opts.params.studioId)) {
      return handles;
    }
    // A studio created a moment ago may not be in the cached list yet: read
    // it once more before calling it a 404. Only this miss waits twice.
    removeOne(queryClient, convexQuery(api.studios.mine), {});
    const [fresh, again] = await load(queryClient, {
      mine: swr(convexQuery(api.studios.mine), {}),
    });
    // Not one of the coach's studios (or not an id at all): a 404, before
    // anything shows it.
    if (!again.mine.some((row) => row.studio._id === opts.params.studioId)) {
      throw notFound();
    }
    return { ...handles, mine: fresh.mine };
  },
  head: () => ({ meta: [{ title: m.studio_meta_title() }] }),
  component: StudioLayout,
});

function StudioLayout() {
  const handles = Route.useLoaderData();
  const context = Route.useRouteContext();
  const params = Route.useParams();
  const router = useRouter();
  const [meThenable] = useQuery(convexQuery(api.profile.get), handles.me);
  const [mineThenable] = useQuery(convexQuery(api.studios.mine), handles.mine);
  const me = use(meThenable);
  const mine = use(mineThenable);
  const [signingOut, startSignOut] = useTransition();

  const studios = mine.map((row): ShellStudio => ({
    _id: row.studio._id,
    accent: row.studio.accent,
    bookingState: row.studio.bookingState,
    name: row.studio.name,
    slug: row.slug,
  }));
  const studio = studios.find((candidate) => candidate._id === params.studioId);
  if (!studio) {
    // The loader 404s first; this is a studio deleted while the page is open.
    throw notFound();
  }

  return (
    <StudioShellView
      coach={{ email: me?.email ?? "", name: me?.name ?? "" }}
      locale={context.locale}
      onLocaleChange={(next) => {
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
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
      studio={studio}
      studios={studios}
    >
      <Outlet />
    </StudioShellView>
  );
}
