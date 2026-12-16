import { createFileRoute, Outlet, useLocation, useRouter } from "@tanstack/react-router";

import { MarketingShellView } from "@/components/marketing/marketing-shell";
import { isComingSoon, isEarlyAccessPreview } from "@/lib/launch-state";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { Route as rootRoute } from "@/routes/__root";

/**
 * The marketing site (`/`, `/features`, `/pricing`, …): a pathless layout
 * with Marvetta's own nav and footer around each page. Pages render in the
 * visitor's language (the cookie, then `Accept-Language`); the switch in the
 * nav changes it in place.
 *
 * While the launch gate is up, a visitor without early access only reaches
 * `/`, which is then the coming-soon page with its own chrome, so the shell
 * steps aside; one with early access sees the site under a thin bar.
 */
export const Route = createFileRoute("/_marketing")({
  component: MarketingLayout,
});

function MarketingLayout() {
  // Subscribing to the context locale re-renders the pages on an in-place
  // language switch, even though the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const path = useLocation({ select: (location) => location.pathname });
  const router = useRouter();
  const launch = rootRoute.useLoaderData({ select: (data) => data.launch });
  if (isComingSoon(launch)) {
    return <Outlet />;
  }
  return (
    <MarketingShellView
      earlyAccess={isEarlyAccessPreview(launch)}
      locale={locale}
      onLocaleChange={(next) => {
        // Invalidating re-runs the root `beforeLoad`, which pushes the new
        // locale through route context (and so `<html lang>` and the head).
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
      path={path}
    >
      <Outlet />
    </MarketingShellView>
  );
}
