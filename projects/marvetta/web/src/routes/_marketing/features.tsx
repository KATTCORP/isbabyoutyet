import { createFileRoute } from "@tanstack/react-router";

import { FeaturesView } from "@/components/marketing/features-view";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/features")({
  head: (ctx) =>
    marketingHead({
      description: m.mk_features_page_lead(),
      locale: ctx.match.context.locale,
      path: "/features",
      title: pageTitle(m.mk_nav_features()),
    }),
  component: FeaturesPage,
});

function FeaturesPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <FeaturesView locale={locale} />;
}
