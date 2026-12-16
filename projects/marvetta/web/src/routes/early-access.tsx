import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { EarlyAccessView } from "@/components/early-access";
import { EARLY_ACCESS_STATUSES, earlyAccessPostResponse } from "@/lib/early-access";
import { earlyAccessSecretsFrom } from "@/lib/launch-gate";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { lenient } from "@/lib/search-params";
import { m } from "@/paraglide/messages";
import { Route as rootRoute } from "@/routes/__root";

/** Unlisted: open while gated, never linked from the site, `noindex` like every page but `/`. */
export const Route = createFileRoute("/early-access")({
  validateSearch: z.object({ status: lenient(z.enum(EARLY_ACCESS_STATUSES)) }),
  head: () => ({ meta: [{ title: m.early_access_meta_title() }] }),
  server: {
    handlers: {
      POST: async (ctx) =>
        await earlyAccessPostResponse(ctx.request, {
          now: () => Date.now(),
          secrets: earlyAccessSecretsFrom(process.env),
        }),
    },
  },
  component: EarlyAccessPage,
});

function EarlyAccessPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const status = Route.useSearch({ select: (search) => search.status ?? null });
  const unlocked = rootRoute.useLoaderData({ select: (data) => data.launch?.unlocked ?? false });
  const router = useRouter();
  return (
    <EarlyAccessView
      locale={locale}
      onLocaleChange={(next) => {
        // Invalidating re-runs the root `beforeLoad`, which pushes the new
        // locale through route context (and so `<html lang>` and the head).
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
      status={status}
      unlocked={unlocked}
    />
  );
}
