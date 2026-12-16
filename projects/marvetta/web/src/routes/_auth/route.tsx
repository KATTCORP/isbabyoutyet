import { load, swr } from "@raf-query/react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { convexQuery } from "@workspace/convex-query";
import { api } from "@marvetta/backend/convex/_generated/api";

import { noIndexHeaders } from "@/lib/robots";

export const Route = createFileRoute("/_auth")({
  headers() {
    return {
      "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
      ...noIndexHeaders(),
    };
  },
  // Signed-in pages only, guarded in the loader (never an async
  // `beforeLoad`). In the browser `profile.get` is cached and live: login,
  // signup and sign-out wait for it to settle (`waitForMe`) before they
  // navigate, so this waits for nothing there.
  //
  // Child loaders start beside this one. Signed out, their queries answer
  // `null`, and the router lets this redirect win.
  loader: async (opts) => {
    const [, data] = await load(opts.context.queryClient, {
      me: swr(convexQuery(api.profile.get), {}),
    });
    if (!data.me) {
      throw redirect({
        replace: true,
        search: { redirect: opts.location.href },
        to: "/auth/login",
      });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return <Outlet />;
}
