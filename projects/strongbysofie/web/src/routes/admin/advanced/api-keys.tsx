import { load, swr, useQuery } from "@raf-query/react";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "@strongbysofie/backend/convex/_generated/api";
import { convexQuery } from "@workspace/convex-query";
import { useMutation } from "convex/react";
import { use } from "react";

import { ApiKeysView } from "@/components/admin/api-keys-view";
import { hasDemoLogin } from "@/lib/has-demo-login";
import { siteOrigin } from "@/lib/site-url";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/advanced/api-keys")({
  loader: async (opts) => {
    const [handles] = await load(opts.context.queryClient, {
      calls: swr(convexQuery(api.mcpTokens.recentCalls), {}),
      keys: swr(convexQuery(api.mcpTokens.list), {}),
    });
    // When the page was loaded, to tell which keys have expired.
    return { ...handles, now: Date.now() };
  },
  head: () => ({ meta: [{ title: `${m.admin_api_title()} · ${m.app_name()}` }] }),
  component: ApiKeysPage,
});

function ApiKeysPage() {
  const locale = useLocale();
  const handles = Route.useLoaderData();
  const [keysThenable] = useQuery(convexQuery(api.mcpTokens.list), handles.keys);
  const [callsThenable] = useQuery(convexQuery(api.mcpTokens.recentCalls), handles.calls);
  // `null` only for non-admins, whom the layout never shows this page.
  const keys = use(keysThenable) ?? [];
  const calls = use(callsThenable) ?? [];
  const createKey = useMutation(api.mcpTokens.create);
  const revokeKey = useMutation(api.mcpTokens.revoke);

  return (
    <ApiKeysView
      actions={{
        onCreate: async (input) => await createKey(input),
        onRevoke: async (id) => {
          await revokeKey({ id });
        },
      }}
      calls={calls}
      connectGuide={hasDemoLogin}
      endpoint={`${siteOrigin()}/api/mcp`}
      keys={keys}
      locale={locale}
      now={handles.now}
    />
  );
}
