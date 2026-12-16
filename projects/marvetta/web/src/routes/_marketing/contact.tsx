import { createFileRoute } from "@tanstack/react-router";

import { ContactView } from "@/components/marketing/page-views";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/contact")({
  head: (ctx) =>
    marketingHead({
      description: m.mk_contact_lead(),
      locale: ctx.match.context.locale,
      path: "/contact",
      title: pageTitle(m.mk_nav_contact()),
    }),
  component: ContactView,
});
