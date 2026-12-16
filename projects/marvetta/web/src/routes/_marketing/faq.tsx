import { createFileRoute } from "@tanstack/react-router";

import { FaqView } from "@/components/marketing/faq-view";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/faq")({
  head: (ctx) =>
    marketingHead({
      description: m.mk_faq_lead(),
      locale: ctx.match.context.locale,
      path: "/faq",
      title: pageTitle(m.mk_nav_faq()),
    }),
  component: FaqPage,
});

function FaqPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <FaqView locale={locale} />;
}
