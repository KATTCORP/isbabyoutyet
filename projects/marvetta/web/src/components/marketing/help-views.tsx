/**
 * The help centre: `/help` (categories, and search over titles and
 * summaries through `?q=`) and `/help/{slug}` (an article with its table of
 * contents and related articles). Articles are content modules in
 * `src/content/help/`.
 */
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, SearchIcon, UserRoundIcon } from "lucide-react";
import { useId } from "react";

import {
  arrowLinkClass,
  DocumentBody,
  LinkArrow,
  Section,
  TableOfContents,
} from "@/components/marketing/marketing-ui";
import { HELP_CATEGORIES } from "@/content/help/types";
import type { HelpArticle, HelpCategory } from "@/content/help/types";
import { formatLocalDateIn } from "@/lib/format";
import { contactEmail, mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const categoryTitles = {
  bookings: () => m.mk_help_cat_bookings(),
  clients: () => m.mk_help_cat_clients(),
  coming: () => m.mk_help_cat_coming(),
  "getting-started": () => m.mk_help_cat_getting_started(),
  offerings: () => m.mk_help_cat_offerings(),
  running: () => m.mk_help_cat_running(),
} satisfies Record<HelpCategory, () => string>;

const categoryBlurbs = {
  bookings: () => m.mk_help_cat_bookings_blurb(),
  clients: () => m.mk_help_cat_clients_blurb(),
  coming: () => m.mk_help_cat_coming_blurb(),
  "getting-started": () => m.mk_help_cat_getting_started_blurb(),
  offerings: () => m.mk_help_cat_offerings_blurb(),
  running: () => m.mk_help_cat_running_blurb(),
} satisfies Record<HelpCategory, () => string>;

/** The name of a help category. */
function helpCategoryTitle(category: HelpCategory): string {
  return categoryTitles[category]();
}

/** An article as a row: title and summary, a link to it. */
function ArticleLink(props: { article: HelpArticle; locale: Locale }) {
  const text = props.article.text[props.locale];
  return (
    <Link
      className="group flex items-start justify-between gap-4 rounded-mk px-4 py-3.5 transition-colors hover:bg-mk-paper-sunken"
      params={{ slug: props.article.slug }}
      to="/help/$slug"
    >
      <span className="flex flex-col gap-1">
        <span className="font-semibold text-mk-ink group-hover:text-mk-track-ink">
          {text.title}
        </span>
        <span className="text-sm leading-relaxed text-mk-ink-muted">{text.summary}</span>
      </span>
      <ArrowRightIcon
        aria-hidden="true"
        className="mt-1 size-4 shrink-0 text-mk-ink-muted transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}

function ContactCard() {
  return (
    <div className="flex flex-col items-start gap-3 rounded-mk-xl bg-mk-paper-sunken p-8 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1">
        <h2 className="mk-display text-2xl">{m.mk_help_contact_title()}</h2>
        <p className="text-mk-ink-muted">{m.mk_help_contact_body()}</p>
      </div>
      <a className={arrowLinkClass} href={mailtoHref(contactEmail)}>
        {contactEmail}
        <LinkArrow />
      </a>
    </div>
  );
}

/**
 * The help centre's front page: search, then every category with its
 * articles, or the articles matching the search.
 *
 * @internal
 */
export function HelpIndexView(props: {
  articles: ReadonlyArray<HelpArticle>;
  locale: Locale;
  onQueryChange: (query: string) => void;
  query: string;
  /** Articles matching `query`; ignored while it's blank. */
  results: ReadonlyArray<HelpArticle>;
}) {
  const inputId = useId();
  const searching = props.query.trim() !== "";
  return (
    <>
      <header className="mk-wash px-5 pt-16 pb-14 sm:px-8 sm:pt-24 sm:pb-16">
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 text-center">
          <span className="mk-eyebrow mk-rise text-mk-track-ink">{m.mk_help_eyebrow()}</span>
          <h1 className="mk-display mk-rise mk-rise-2 text-5xl sm:text-7xl">{m.mk_help_title()}</h1>
          <p className="mk-rise mk-rise-3 max-w-xl text-lg text-mk-ink-muted">{m.mk_help_lead()}</p>
          <form
            className="mk-rise mk-rise-4 relative mt-3 w-full max-w-xl"
            onSubmit={(event) => {
              event.preventDefault();
            }}
            role="search"
          >
            <label className="sr-only" htmlFor={inputId}>
              {m.mk_help_search_label()}
            </label>
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-mk-ink-muted"
            />
            <input
              autoComplete="off"
              className="h-14 w-full rounded-full border border-mk-line bg-mk-paper-raised pr-5 pl-13 text-lg text-mk-ink shadow-mk-soft outline-none placeholder:text-mk-ink-muted focus-visible:border-mk-track focus-visible:ring-4 focus-visible:ring-mk-track/15"
              defaultValue={props.query}
              id={inputId}
              name="q"
              onChange={(event) => {
                props.onQueryChange(event.currentTarget.value);
              }}
              placeholder={m.mk_help_search_placeholder()}
              type="search"
            />
          </form>
        </div>
      </header>

      <Section className="pt-8 sm:pt-12" id={undefined} labelledBy={undefined}>
        {searching ? (
          <section aria-live="polite" className="mx-auto flex max-w-3xl flex-col gap-4">
            <h2 className="mk-display text-2xl">
              {props.results.length > 0
                ? m.mk_help_results({ query: props.query.trim() })
                : m.mk_help_no_results({ query: props.query.trim() })}
            </h2>
            {props.results.length > 0 ? (
              <ul className="flex flex-col divide-y divide-mk-line rounded-mk-lg border border-mk-line bg-mk-paper-raised p-2">
                {props.results.map((article) => (
                  <li key={article.slug}>
                    <ArticleLink article={article} locale={props.locale} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-mk-ink-muted">{m.mk_help_no_results_body()}</p>
            )}
          </section>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {HELP_CATEGORIES.map((category) => (
              <section
                aria-labelledby={`help-${category}`}
                className="mk-reveal flex flex-col gap-2 rounded-mk-xl border border-mk-line bg-mk-paper-raised p-4 sm:p-6"
                key={category}
              >
                <div className="flex flex-col gap-1 px-4 pt-2 pb-2">
                  <h2 className="mk-display text-2xl" id={`help-${category}`}>
                    {categoryTitles[category]()}
                  </h2>
                  <p className="text-sm text-mk-ink-muted">{categoryBlurbs[category]()}</p>
                </div>
                <ul className="flex flex-col">
                  {props.articles
                    .filter((article) => article.category === category)
                    .map((article) => (
                      <li key={article.slug}>
                        <ArticleLink article={article} locale={props.locale} />
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        <div className="mt-16">
          <ContactCard />
        </div>
      </Section>
    </>
  );
}

/**
 * One help article: where it sits, its sections with a table of contents,
 * and what to read next.
 *
 * @internal
 */
export function HelpArticleView(props: {
  article: HelpArticle;
  locale: Locale;
  related: ReadonlyArray<HelpArticle>;
}) {
  const document = props.article.text[props.locale];
  return (
    <article className="px-5 sm:px-8">
      <header className="mx-auto flex w-full max-w-6xl flex-col gap-5 pt-12 pb-10 sm:pt-16">
        <nav aria-label={m.mk_help_breadcrumb()} className="text-sm text-mk-ink-muted">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link className="hover:text-mk-ink hover:underline" to="/help">
                {m.mk_help_eyebrow()}
              </Link>
            </li>
            <li aria-hidden="true">{"/"}</li>
            <li>{helpCategoryTitle(props.article.category)}</li>
          </ol>
        </nav>
        <h1 className="mk-display mk-rise max-w-4xl text-4xl sm:text-6xl">{document.title}</h1>
        <p className="mk-rise mk-rise-2 max-w-2xl text-xl leading-relaxed text-mk-ink-muted">
          {document.summary}
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm text-mk-ink-muted">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-mk-track-soft px-3 py-1 font-semibold text-mk-track-ink">
            <UserRoundIcon aria-hidden="true" className="size-3.5" />
            {props.article.audience === "coach" ? m.mk_help_for_coaches() : m.mk_help_for_clients()}
          </span>
          <span>
            {m.mk_help_updated({
              date: formatLocalDateIn({
                date: props.article.updated,
                locale: props.locale,
                style: "month",
              }),
            })}
          </span>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-6xl gap-12 border-t border-mk-line pt-12 pb-20 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <TableOfContents document={document} />
        </aside>
        <div className="flex max-w-3xl flex-col gap-16">
          <DocumentBody document={document} />
          <section aria-labelledby="related-title" className="flex flex-col gap-4">
            <h2 className="mk-display text-2xl" id="related-title">
              {m.mk_help_related()}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {props.related.map((article) => (
                <li
                  className="rounded-mk-lg border border-mk-line bg-mk-paper-raised p-1"
                  key={article.slug}
                >
                  <ArticleLink article={article} locale={props.locale} />
                </li>
              ))}
            </ul>
          </section>
          <ContactCard />
        </div>
      </div>
    </article>
  );
}
