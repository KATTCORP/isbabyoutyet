import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";

import { SettingsView } from "@/components/admin/settings-view";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/settings")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      seller: swr(convexQuery(api.settings.getSeller), {}),
    });
    return handles;
  },
  head: () => ({ meta: [{ title: `${m.admin_settings_title()} · ${m.app_name()}` }] }),
  component: SettingsPage,
});

function SettingsPage() {
  // Re-render on an in-place language switch.
  Route.useRouteContext({ select: (context) => context.locale });
  const [sellerThenable] = useQuery(
    convexQuery(api.settings.getSeller),
    Route.useLoaderData().seller,
  );
  // `null` only for non-admins, whom the layout never shows this page.
  const seller = use(sellerThenable)?.seller ?? null;
  const saveSeller = useMutation(api.settings.saveSeller);

  return (
    <SettingsView
      // A fresh form once the details exist, so it starts from what is saved.
      key={seller === null ? "new" : "saved"}
      onSave={async (next) => {
        await saveSeller({ seller: next });
      }}
      seller={seller}
      testData={hasDemoLogin}
    />
  );
}
