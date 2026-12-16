import { createFileRoute } from "@tanstack/react-router";

import { AboutView } from "@/components/marketing/page-views";
import { ABOUT } from "@/content/about";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/about")({
  head: (ctx) =>
    marketingHead({
      description: ABOUT[ctx.match.context.locale].summary,
      locale: ctx.match.context.locale,
      path: "/about",
      title: pageTitle(m.mk_nav_about()),
    }),
  component: AboutPage,
});

function AboutPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  return <AboutView locale={locale} />;
}
