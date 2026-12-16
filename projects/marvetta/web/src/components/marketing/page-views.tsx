/** The smaller pages: about, contact, and the legal documents. */
import { Link } from "@tanstack/react-router";
import { BookOpenIcon, MailIcon, MessageCircleQuestionIcon, TriangleAlertIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  arrowLinkClass,
  DocumentBody,
  InviteAndDemoLinks,
  LinkArrow,
  PageHeader,
  Section,
  TableOfContents,
} from "@/components/marketing/marketing-ui";
import { ABOUT } from "@/content/about";
import type { LegalDocument } from "@/content/legal";
import { formatLocalDateIn } from "@/lib/format";
import { companyName, contactEmail, mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * `/about`: why Marvetta exists and who makes it.
 *
 * @internal
 */
export function AboutView(props: { locale: Locale }) {
  const document = ABOUT[props.locale];
  return (
    <>
      <PageHeader eyebrow={m.mk_about_eyebrow()} lead={document.summary} title={document.title}>
        {null}
      </PageHeader>
      <Section className="pt-6 sm:pt-10" id={undefined} labelledBy={undefined}>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="max-w-3xl">
            <DocumentBody document={document} />
          </div>
          <aside className="flex flex-col gap-4 self-start rounded-mk-xl bg-mk-paper-sunken p-7 lg:sticky lg:top-24">
            <span className="mk-eyebrow text-mk-ink-muted">{m.mk_about_facts()}</span>
            <dl className="flex flex-col gap-3 text-sm">
              <div className="flex flex-col">
                <dt className="text-mk-ink-muted">{m.mk_about_company()}</dt>
                <dd className="font-semibold">{companyName}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-mk-ink-muted">{m.mk_about_based()}</dt>
                <dd className="font-semibold">{m.mk_about_sweden()}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-mk-ink-muted">{m.mk_about_contact()}</dt>
                <dd>
                  <a
                    className="font-semibold text-mk-plum-ink hover:underline"
                    href={mailtoHref(contactEmail)}
                  >
                    {contactEmail}
                  </a>
                </dd>
              </div>
            </dl>
          </aside>
        </div>
        <div className="mt-16">
          <InviteAndDemoLinks tone="paper" />
        </div>
      </Section>
    </>
  );
}

function ContactCard(props: { action: ReactNode; body: string; icon: LucideIcon; title: string }) {
  const Icon = props.icon;
  return (
    <li className="mk-reveal flex flex-col gap-4 rounded-mk-xl border border-mk-line bg-mk-paper-raised p-8">
      <span className="flex size-11 items-center justify-center rounded-full bg-mk-plum-soft text-mk-plum-ink">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <h2 className="mk-display text-2xl">{props.title}</h2>
      <p className="leading-relaxed text-mk-ink-muted">{props.body}</p>
      <div className="mt-auto">{props.action}</div>
    </li>
  );
}

/**
 * `/contact`: email, the help centre, and the invite form.
 *
 * @internal
 */
export function ContactView() {
  return (
    <>
      <PageHeader
        eyebrow={m.mk_contact_eyebrow()}
        lead={m.mk_contact_lead()}
        title={m.mk_contact_title()}
      >
        <a
          className="mk-display mt-2 text-3xl text-mk-plum-ink underline decoration-mk-plum/30 underline-offset-8 hover:decoration-mk-plum sm:text-4xl"
          href={mailtoHref(contactEmail)}
        >
          {contactEmail}
        </a>
      </PageHeader>
      <Section className="pt-6 sm:pt-10" id={undefined} labelledBy={undefined}>
        <ul className="grid gap-5 md:grid-cols-3">
          <ContactCard
            action={
              <a className={arrowLinkClass} href={mailtoHref(contactEmail)}>
                {m.mk_contact_email_action()}
                <LinkArrow />
              </a>
            }
            body={m.mk_contact_email_body()}
            icon={MailIcon}
            title={m.mk_contact_email_title()}
          />
          <ContactCard
            action={
              <Link className={arrowLinkClass} to="/invite">
                {m.mk_cta_invite()}
                <LinkArrow />
              </Link>
            }
            body={m.mk_contact_invite_body()}
            icon={MessageCircleQuestionIcon}
            title={m.mk_contact_invite_title()}
          />
          <ContactCard
            action={
              <Link className={arrowLinkClass} to="/help">
                {m.mk_contact_help_action()}
                <LinkArrow />
              </Link>
            }
            body={m.mk_contact_help_body()}
            icon={BookOpenIcon}
            title={m.mk_contact_help_title()}
          />
        </ul>
        <p className="mt-12 text-sm text-mk-ink-muted">
          {m.mk_contact_company({ company: companyName })}
        </p>
      </Section>
    </>
  );
}

/**
 * `/terms` and `/privacy`: a legal document, marked as a draft until a
 * lawyer has read it.
 *
 * @internal
 */
export function LegalView(props: { document: LegalDocument; locale: Locale }) {
  const document = props.document[props.locale];
  return (
    <>
      <PageHeader eyebrow={m.mk_legal_eyebrow()} lead={document.summary} title={document.title}>
        <div className="mt-2 flex flex-col gap-3">
          <p
            className="flex max-w-2xl items-start gap-3 rounded-mk border border-mk-sun bg-mk-sun/15 p-4 text-sm leading-relaxed text-mk-ink"
            role="note"
          >
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {m.mk_legal_draft()}
          </p>
          <span className="text-sm text-mk-ink-muted">
            {m.mk_legal_updated({
              date: formatLocalDateIn({
                date: props.document.updated,
                locale: props.locale,
                style: "month",
              }),
            })}
          </span>
        </div>
      </PageHeader>
      <Section className="pt-6 sm:pt-10" id={undefined} labelledBy={undefined}>
        <div className="grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <TableOfContents document={document} />
          </aside>
          <div className="max-w-3xl">
            <DocumentBody document={document} />
          </div>
        </div>
      </Section>
    </>
  );
}
