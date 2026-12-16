/**
 * The marketing site's building blocks: sections, headings, call-to-action
 * links, disclosures and the long-form document renderer. Colours, fonts
 * and radii come only from the brand tokens (`mk-*`, `marketing.css`).
 */
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowRightIcon, CircleAlertIcon, LightbulbIcon, PlusIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { ContentBlock, ContentDocument } from "@/content/types";
import { m } from "@/paraglide/messages";

/** The plum pill: the page's one main action. */
export const primaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-mk-plum px-6 text-[0.95rem] font-semibold text-mk-on-plum shadow-mk-soft transition hover:bg-mk-plum-strong hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum";

/** The quiet pill beside it. */
const secondaryButtonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-mk-line bg-mk-paper-raised/70 px-6 text-[0.95rem] font-semibold text-mk-ink transition hover:border-mk-ink/30 hover:bg-mk-paper-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum";

/** A text link with an arrow that nudges on hover. */
export const arrowLinkClass =
  "group inline-flex items-center gap-1.5 font-semibold text-mk-plum-ink underline-offset-4 hover:underline";

/** A full-width band of the page with the shared horizontal rhythm. */
export function Section(props: {
  children: ReactNode;
  className: string;
  id: string | undefined;
  labelledBy: string | undefined;
}) {
  return (
    <section
      aria-labelledby={props.labelledBy}
      className={cn("px-5 py-20 sm:px-8 sm:py-28", props.className)}
      id={props.id}
    >
      <div className="mx-auto w-full max-w-6xl">{props.children}</div>
    </section>
  );
}

/** Eyebrow, headline and lead that open a section. */
export function SectionIntro(props: {
  eyebrow: string;
  id: string;
  lead: string;
  title: ReactNode;
}) {
  return (
    <div className="mk-reveal flex max-w-3xl flex-col gap-4">
      <span className="mk-eyebrow text-mk-plum-ink">{props.eyebrow}</span>
      <h2 className="mk-display text-4xl sm:text-5xl" id={props.id}>
        {props.title}
      </h2>
      <p className="max-w-2xl text-lg leading-relaxed text-pretty text-mk-ink-muted">
        {props.lead}
      </p>
    </div>
  );
}

/** The top of an inner page: eyebrow, a big title and a lead. */
export function PageHeader(props: {
  children: ReactNode;
  eyebrow: string;
  lead: string;
  title: ReactNode;
}) {
  return (
    <header className="mk-wash px-5 pt-16 pb-14 sm:px-8 sm:pt-24 sm:pb-20">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-5">
        <span className="mk-eyebrow mk-rise text-mk-plum-ink">{props.eyebrow}</span>
        <h1 className="mk-display mk-rise mk-rise-2 max-w-4xl text-5xl sm:text-7xl">
          {props.title}
        </h1>
        <p className="mk-rise mk-rise-3 max-w-2xl text-lg leading-relaxed text-pretty text-mk-ink-muted sm:text-xl">
          {props.lead}
        </p>
        {props.children}
      </div>
    </header>
  );
}

/** "Request an invite" and "See the live demo", the pair every page ends on. */
export function InviteAndDemoLinks(props: { tone: "night" | "paper" }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        className={cn(
          primaryButtonClass,
          props.tone === "night" && "bg-mk-on-night text-mk-night hover:bg-mk-on-night/90",
        )}
        to="/invite"
      >
        {m.mk_cta_invite()}
        <ArrowRightIcon aria-hidden="true" className="size-4" />
      </Link>
      <Link
        className={cn(
          secondaryButtonClass,
          props.tone === "night" &&
            "border-mk-on-night/25 bg-transparent text-mk-on-night hover:border-mk-on-night/50 hover:bg-mk-on-night/10",
        )}
        to="/demo"
      >
        {m.mk_cta_demo()}
      </Link>
    </div>
  );
}

/**
 * A question and its answer as a native disclosure: keyboard and screen
 * reader support come with `<details>`, and it needs no state.
 */
export function Disclosure(props: { children: ReactNode; id: string; question: string }) {
  return (
    <details className="mk-details group border-b border-mk-line" id={props.id}>
      <summary className="flex items-center justify-between gap-6 py-5 text-left text-lg font-semibold text-mk-ink transition-colors hover:text-mk-plum-ink">
        {props.question}
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-mk-line transition-colors group-open:border-mk-plum group-open:bg-mk-plum group-open:text-mk-on-plum">
          <PlusIcon aria-hidden="true" className="mk-details-icon size-4 transition-transform" />
        </span>
      </summary>
      <div className="max-w-3xl pb-6 text-[1.02rem] leading-relaxed text-mk-ink-muted">
        {props.children}
      </div>
    </details>
  );
}

/** One block of a help article or legal page. */
function Block(props: { block: ContentBlock }) {
  const block = props.block;
  switch (block.kind) {
    case "paragraph": {
      return <p>{block.text}</p>;
    }
    case "steps": {
      return (
        <ol className="flex flex-col gap-3">
          {block.items.map((item, index) => (
            <li className="flex gap-4" key={item}>
              <span className="mk-display flex size-8 shrink-0 items-center justify-center rounded-full bg-mk-plum-soft text-base text-mk-plum-ink tabular-nums">
                {index + 1}
              </span>
              <span className="pt-1">{item}</span>
            </li>
          ))}
        </ol>
      );
    }
    case "list": {
      return (
        <ul className="flex flex-col gap-2.5">
          {block.items.map((item) => (
            <li className="flex gap-3" key={item}>
              <span
                aria-hidden="true"
                className="mt-2.5 size-1.5 shrink-0 rounded-full bg-mk-plum"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    }
    case "tip": {
      return (
        <aside className="flex gap-3 rounded-mk bg-mk-plum-soft/70 p-4 text-mk-ink">
          <LightbulbIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-mk-plum-ink" />
          <p>
            <strong className="font-semibold">{m.mk_doc_tip()}</strong> {block.text}
          </p>
        </aside>
      );
    }
    case "note": {
      return (
        <aside className="flex gap-3 rounded-mk border border-mk-line bg-mk-paper-sunken p-4 text-mk-ink">
          <CircleAlertIcon
            aria-hidden="true"
            className="mt-0.5 size-5 shrink-0 text-mk-ink-muted"
          />
          <p>
            <strong className="font-semibold">{m.mk_doc_note()}</strong> {block.text}
          </p>
        </aside>
      );
    }
  }
}

/** A document's sections, each an anchored heading over its blocks. */
export function DocumentBody(props: { document: ContentDocument }) {
  return (
    <div className="flex flex-col gap-12">
      {props.document.sections.map((section) => (
        <section
          aria-labelledby={section.id}
          className="flex scroll-mt-28 flex-col gap-5"
          key={section.id}
        >
          <h2 className="mk-display text-3xl" id={section.id}>
            {section.heading}
          </h2>
          <div className="flex flex-col gap-5 text-[1.05rem] leading-relaxed text-mk-ink/85">
            {section.blocks.map((block, index) => (
              <Block block={block} key={index} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/** "On this page": links to a document's sections. */
export function TableOfContents(props: { document: ContentDocument }) {
  return (
    <nav aria-label={m.mk_doc_contents()} className="flex flex-col gap-3">
      <span className="mk-eyebrow text-mk-ink-muted">{m.mk_doc_contents()}</span>
      <ol className="flex flex-col gap-1 border-l border-mk-line">
        {props.document.sections.map((section) => (
          <li key={section.id}>
            <a
              className="-ml-px block border-l border-transparent py-1 pl-4 text-sm text-mk-ink-muted transition-colors hover:border-mk-plum hover:text-mk-ink"
              href={`#${section.id}`}
            >
              {section.heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The arrow icon for an arrow link. */
export function LinkArrow() {
  return (
    <ArrowRightIcon
      aria-hidden="true"
      className="size-4 transition-transform group-hover:translate-x-0.5"
    />
  );
}
