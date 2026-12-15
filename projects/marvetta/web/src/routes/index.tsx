import { createFileRoute, useRouter } from "@tanstack/react-router";

import { brandViews } from "@/components/brands/registry";
import { setLocaleInPlace } from "@/lib/paraglide-setup";
import { contactEmail } from "@/lib/site";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  // Subscribing to the context locale re-renders the page on an in-place
  // language switch, even though the URL is unchanged.
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const brand = Route.useRouteContext({ select: (context) => context.brand });
  const router = useRouter();
  const BrandView = brandViews[brand];

  return (
    <BrandView
      contactEmail={contactEmail}
      locale={locale}
      onLocaleChange={(next) => {
        // Invalidating re-runs the root `beforeLoad`, which pushes the new
        // locale through route context (and so `<html lang>` and the head).
        void setLocaleInPlace(next).then(() => router.invalidate());
      }}
    />
  );
}
