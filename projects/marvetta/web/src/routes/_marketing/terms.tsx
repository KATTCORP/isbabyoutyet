import { createFileRoute } from "@tanstack/react-router";

import { LegalView } from "@/components/marketing/page-views";
import { TERMS } from "@/content/legal";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";

export const Route = createFileRoute("/_marketing/terms")({
  head: (ctx) => {
    const locale = ctx.match.context.locale;
    return marketingHead({
      description: TERMS[locale].summary,
      locale,
      path: "/terms",
      title: pageTitle(TERMS[locale].title),
    });
  },
  component: TermsPage,
});

function TermsPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <LegalView document={TERMS} locale={locale} />;
}
