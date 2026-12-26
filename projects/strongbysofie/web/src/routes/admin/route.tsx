import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { clearFormDrafts } from "@workspace/ui-patterns/form";
import { use, useTransition } from "react";
import { toast } from "sonner";

import { AdminShell, NotAdminView } from "@/components/admin/admin-shell";
import type { SignOutControl } from "@/components/admin/admin-shell";
import { withoutAddressLocale } from "@/lib/address-locale";
import { signOutThenGo } from "@/lib/auth-client";
import { noIndexHeaders } from "@/lib/robots";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin")({
  headers() {
    return {
      "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
      ...noIndexHeaders(),
    };
  },
  // Signed-in pages only, guarded in the loader (never an async
  // `beforeLoad`). In the browser `profile.get` is cached and live: login and
  // sign-out wait for it to settle (`waitForMe`) before they navigate, so
  // this waits for nothing there.
  //
  // Child loaders start beside this one. For a visitor this turns away, their
  // admin queries answer `null` (`courses.listAll`, `courses.get`), and the
  // router lets this redirect win. A signed-in non-admin stays: the layout
  // shows them the "not an admin" page instead of the child.
  loader: async (opts) => {
    const [handles, data] = await load(opts.context.queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
    });
    if (!data.me) {
      // Signed out, or the session expired: what was typed into a form
      // before stays with that session, never the next person's.
      clearFormDrafts();
      throw redirect({
        replace: true,
        // Without its language, which goes to the login page's own address
        // (`keepAddressLocale`): it may be changed there before coming back.
        search: { redirect: withoutAddressLocale(opts.location.href) },
        to: "/auth/login",
      });
    }
    return handles;
  },
  head: () => ({
    meta: [
      { title: `${m.admin_title()} · ${m.app_name()}` },
      { content: "noindex, nofollow", name: "robots" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  // Re-render on an in-place language switch.
  useLocale();
  const handles = Route.useLoaderData();
  const context = Route.useRouteContext();
  const router = useRouter();
  const [meThenable] = useQuery(convexQuery(api.profile.get), handles.me);
  const me = use(meThenable);
  const [signingOut, startSignOut] = useTransition();

  const signOut: SignOutControl = {
    onSignOut: () => {
      startSignOut(async () => {
        await signOutThenGo({
          convexClient: context.convexClient,
          navigate: () => router.navigate({ replace: true, to: "/" }),
          queryClient: context.queryClient,
        }).catch((error) => {
          toast.error(error instanceof Error ? error.message : m.auth_sign_out_failed());
        });
      });
    },
    signingOut,
  };

  if (!me?.isAdmin) {
    return <NotAdminView email={me?.email ?? ""} signOut={signOut} />;
  }
  return (
    <AdminShell email={me.email} signOut={signOut}>
      <Outlet />
    </AdminShell>
  );
}
