import { createFileRoute } from "@tanstack/react-router";

import { LegalView } from "@/components/marketing/page-views";
import { PRIVACY } from "@/content/legal";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";

export const Route = createFileRoute("/_marketing/privacy")({
  head: (ctx) => {
    const locale = ctx.match.context.locale;
    return marketingHead({
      description: PRIVACY[locale].summary,
      locale,
      path: "/privacy",
      title: pageTitle(PRIVACY[locale].title),
    });
  },
  component: PrivacyPage,
});

function PrivacyPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <LegalView document={PRIVACY} locale={locale} />;
}
