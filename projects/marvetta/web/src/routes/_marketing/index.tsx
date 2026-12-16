import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";

import { ComingSoonView } from "@/components/coming-soon";
import { LandingView } from "@/components/marketing/landing-view";
import { isComingSoon } from "@/lib/launch-state";
import { marketingHead } from "@/lib/marketing-seo";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { lenient } from "@/lib/search-params";
import { contactEmail } from "@/lib/site";
import { WAITLIST_STATUSES } from "@/lib/waitlist-form";
import { m } from "@/paraglide/messages";
import { Route as rootRoute } from "@/routes/__root";
import { useWaitlistForm, waitlistPostHandler } from "@/routes/_marketing/-waitlist";

/**
 * `/`: the marketing landing, or, for visitors the launch gate keeps out,
 * the coming-soon page. Both end with the waitlist, which posts here.
 */
export const Route = createFileRoute("/_marketing/")({
  validateSearch: z.object({ waitlist: lenient(z.enum(WAITLIST_STATUSES)) }),
  head: (ctx) => {
    const head = marketingHead({
      description: m.meta_description(),
      locale: ctx.match.context.locale,
      path: "",
      title: m.meta_title(),
    });
    // The one page search engines may index; the root marks every other one `noindex`.
    return { ...head, meta: [...head.meta, { content: m.robots_index(), name: "robots" }] };
  },
  server: {
    handlers: {
      POST: waitlistPostHandler("/"),
    },
  },
  component: HomePage,
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even though the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const status = Route.useSearch({ select: (search) => search.waitlist ?? null });
  const comingSoon = rootRoute.useLoaderData({ select: (data) => isComingSoon(data.launch) });
  const router = useRouter();
  const waitlist = useWaitlistForm({ defaultRole: "coach", path: "/", status });

  if (!comingSoon) {
    return <LandingView locale={locale} waitlist={waitlist} />;
  }
  return (
    <ComingSoonView
      contactEmail={contactEmail}
      locale={locale}
      onLocaleChange={(next) => {
        // Invalidating re-runs the root `beforeLoad`, which pushes the new
        // locale through route context (and so `<html lang>` and the head).
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
      waitlist={waitlist}
    />
  );
}
