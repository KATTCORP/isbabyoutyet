import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { HelpArticleView } from "@/components/marketing/help-views";
import { arrowLinkClass, PageHeader } from "@/components/marketing/marketing-ui";
import { HELP_ARTICLES, helpArticle } from "@/content/help";
import { marketingHead, pageTitle } from "@/lib/marketing-seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_marketing/help/$slug")({
  loader: (opts) => {
    const article = helpArticle(opts.params.slug);
    if (!article) {
      throw notFound();
    }
    return { slug: article.slug };
  },
  head: (ctx) => {
    const article = ctx.loaderData ? helpArticle(ctx.loaderData.slug) : null;
    const locale = ctx.match.context.locale;
    return article
      ? marketingHead({
          description: article.text[locale].summary,
          locale,
          path: `/help/${article.slug}`,
          title: pageTitle(article.text[locale].title),
        })
      : { meta: [{ title: pageTitle(m.mk_help_missing_title()) }] };
  },
  component: HelpArticlePage,
  notFoundComponent: HelpArticleMissing,
});

function HelpArticlePage() {
  const locale = Route.useRouteContext({ select: (context) => context.locale });
  const slug = Route.useLoaderData({ select: (data) => data.slug });
  // The loader only returns slugs of articles that exist.
  const article = helpArticle(slug)!;
  const related = HELP_ARTICLES.filter((candidate) => article.related.includes(candidate.slug));
  return <HelpArticleView article={article} locale={locale} related={related} />;
}

function HelpArticleMissing() {
  return (
    <PageHeader
      eyebrow={m.mk_help_title()}
      lead={m.mk_help_missing_body()}
      title={m.mk_help_missing_title()}
    >
      <Link className={arrowLinkClass} to="/help">
        {m.mk_help_missing_back()}
      </Link>
    </PageHeader>
  );
}
