/** `/faq`: questions in groups, each a native disclosure. */
import { Link } from "@tanstack/react-router";

import {
  arrowLinkClass,
  Disclosure,
  LinkArrow,
  PageHeader,
  Section,
} from "@/components/marketing/marketing-ui";
import { FAQ } from "@/content/faq";
import { contactEmail, mailtoHref } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * The FAQ page.
 *
 * @internal
 */
export function FaqView(props: { locale: Locale }) {
  const groups = FAQ[props.locale];
  return (
    <>
      <PageHeader eyebrow={m.mk_faq_eyebrow()} lead={m.mk_faq_lead()} title={m.mk_faq_title()}>
        <nav aria-label={m.mk_faq_groups()} className="mt-4 flex flex-wrap gap-2">
          {groups.map((group) => (
            <a
              className="rounded-full border border-mk-line bg-mk-paper-raised px-4 py-2 text-sm font-semibold transition-colors hover:border-mk-track"
              href={`#${group.id}`}
              key={group.id}
            >
              {group.title}
            </a>
          ))}
        </nav>
      </PageHeader>
      <Section className="pt-6 sm:pt-10" id={undefined} labelledBy={undefined}>
        <div className="flex flex-col gap-16">
          {groups.map((group) => (
            <section
              aria-labelledby={`${group.id}-title`}
              className="grid scroll-mt-24 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]"
              id={group.id}
              key={group.id}
            >
              <h2 className="mk-display text-3xl" id={`${group.id}-title`}>
                {group.title}
              </h2>
              <div className="border-t border-mk-line">
                {group.items.map((item) => (
                  <Disclosure id={`${group.id}-${item.id}`} key={item.id} question={item.question}>
                    <p>{item.answer}</p>
                    {item.help ? (
                      <Link
                        className={`${arrowLinkClass} mt-3 text-sm`}
                        params={{ slug: item.help }}
                        to="/help/$slug"
                      >
                        {m.mk_faq_read_more()}
                        <LinkArrow />
                      </Link>
                    ) : null}
                  </Disclosure>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="mt-20 flex flex-col items-start gap-3 rounded-mk-xl bg-mk-paper-sunken p-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="mk-display text-2xl">{m.mk_faq_more_title()}</h2>
            <p className="text-mk-ink-muted">{m.mk_faq_more_body()}</p>
          </div>
          <a className={arrowLinkClass} href={mailtoHref(contactEmail)}>
            {contactEmail}
            <LinkArrow />
          </a>
        </div>
      </Section>
    </>
  );
}
