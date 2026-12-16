import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useDeferredValue } from "react";
import { z } from "zod";

import { HelpIndexView } from "@/components/marketing/help-views";
import { HELP_ARTICLES } from "@/content/help";
import { searchHelp } from "@/lib/help-search";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { lenient } from "@/lib/search-params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/help/")({
  validateSearch: z.object({ q: lenient(z.string().max(200)) }),
  head: (ctx) =>
    marketingHead({
      description: m.mk_help_lead(),
      locale: ctx.match.context.locale,
      path: "/help",
      title: pageTitle(m.mk_help_title()),
    }),
  component: HelpPage,
});

function HelpPage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const query = Route.useSearch({ select: (search) => search.q ?? "" });
  const deferred = useDeferredValue(query);
  const navigate = useNavigate();
  return (
    <HelpIndexView
      articles={HELP_ARTICLES}
      locale={locale}
      onQueryChange={(next) => {
        void navigate({
          replace: true,
          resetScroll: false,
          search: { q: next === "" ? undefined : next },
          to: "/help",
        });
      }}
      query={query}
      results={searchHelp(HELP_ARTICLES, { locale, query: deferred })}
    />
  );
}
