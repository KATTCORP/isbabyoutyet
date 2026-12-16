import type {
  PublicOffering,
  PublicPageContent,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import { cn } from "cn";
import { AtSignIcon, MailIcon, MapPinIcon, PhoneIcon, PlusIcon } from "lucide-react";

import { StudioHero } from "@/components/site/site-hero";
import { kindTitle } from "@/components/site/site-text";
import { OfferingCard, SectionLink, SessionCard, SiteSection } from "@/components/site/site-ui";
import { addressLine, mapUrl } from "@/lib/booking-calendar";
import { localizedIn } from "@/lib/format";
import { mailtoHref } from "@/lib/site";
import { groupOfferings } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * A studio's home page: the hero, what's coming up (bookable), everything
 * on offer grouped by kind, the coach's story and what to expect, kind
 * words, questions, and how to find and reach the studio. Sections a young
 * studio hasn't written yet are left out.
 *
 * @internal
 */
export function StudioHomeView(props: {
  locale: Locale;
  offerings: ReadonlyArray<PublicOffering>;
  page: PublicPageContent;
  studio: PublicStudio;
  today: string;
  upcoming: ReadonlyArray<PublicSession>;
  viewerTimeZone: string | null;
}) {
  const locale = props.locale;
  const studio = props.studio;
  const groups = groupOfferings(props.offerings);
  const bio = localizedIn(props.page.bio, locale);
  const about = localizedIn(studio.about, locale);
  const editorial = studio.theme === "editorial";

  return (
    <div className="site-sections flex flex-col gap-[var(--site-section-gap)] pb-[var(--site-section-gap)]">
      <StudioHero
        locale={locale}
        next={props.upcoming[0] ?? null}
        offerings={props.offerings}
        studio={studio}
        today={props.today}
      />

      <SiteSection
        action={<SectionLink handle={studio.slug}>{m.site_next_all({}, { locale })}</SectionLink>}
        className=""
        eyebrow={m.site_next_eyebrow({}, { locale })}
        id="next"
        title={m.site_next_title({}, { locale })}
      >
        {props.upcoming.length === 0 ? (
          <p className="text-site-muted">{m.site_next_empty({}, { locale })}</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {props.upcoming.map((session) => (
              <li key={session._id}>
                <SessionCard
                  locale={locale}
                  session={session}
                  studio={studio}
                  today={props.today}
                  viewerTimeZone={props.viewerTimeZone}
                />
              </li>
            ))}
          </ul>
        )}
      </SiteSection>

      {groups.length > 0 ? (
        <SiteSection
          action={null}
          className=""
          eyebrow={m.site_offerings_eyebrow({}, { locale })}
          id="offerings"
          title={m.site_offerings_title({}, { locale })}
        >
          <div className="flex flex-col gap-12">
            {groups.map((group) => (
              <div className="flex flex-col gap-5" key={group.kind}>
                <h3 className="site-label text-site-muted">{kindTitle(group.kind, locale)}</h3>
                <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {group.offerings.map((offering) => (
                    <li key={offering._id}>
                      <OfferingCard locale={locale} offering={offering} studio={studio} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </SiteSection>
      ) : null}

      {bio || about || props.page.highlights.length > 0 ? (
        <SiteSection
          action={null}
          className=""
          eyebrow={m.site_about_eyebrow({}, { locale })}
          id="about"
          title={m.site_about_title({ studio: studio.name }, { locale })}
        >
          <div className="grid gap-10 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-16">
            <div className="flex flex-col gap-5 text-lg leading-relaxed">
              {bio ? <p className={cn(editorial && "site-dropcap")}>{bio}</p> : null}
              {about && !editorial ? <p className="text-site-muted">{about}</p> : null}
            </div>
            {props.page.highlights.length > 0 ? (
              <div className="flex flex-col gap-4">
                <h3 className="site-label text-site-muted">
                  {m.site_highlights_title({}, { locale })}
                </h3>
                <ol className="flex flex-col gap-3">
                  {props.page.highlights.map((highlight, index) => (
                    <li className="site-card flex gap-4 p-5" key={`${index}-${highlight.title.en}`}>
                      <span className="site-display site-numerals text-3xl leading-none text-site-accent-ink">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="flex flex-col gap-1">
                        <span className="font-bold">{localizedIn(highlight.title, locale)}</span>
                        <span className="text-[0.95rem] leading-relaxed text-site-muted">
                          {localizedIn(highlight.body, locale)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </SiteSection>
      ) : null}

      {props.page.testimonials.length > 0 ? (
        <SiteSection
          action={null}
          className=""
          eyebrow={null}
          id="words"
          title={m.site_testimonials_title({}, { locale })}
        >
          <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {props.page.testimonials.map((testimonial, index) => (
              <li key={`${index}-${testimonial.name}`}>
                <figure className="site-card flex h-full flex-col gap-5 p-6 sm:p-7">
                  <span
                    aria-hidden="true"
                    className="site-display text-6xl leading-[0.5] text-site-accent-ink"
                  >
                    {"“"}
                  </span>
                  <blockquote className="site-quote flex-1 text-[1.3rem]">
                    {localizedIn(testimonial.quote, locale)}
                  </blockquote>
                  <figcaption className="flex flex-col text-sm">
                    <span className="font-bold">{testimonial.name}</span>
                    <span className="text-site-muted">
                      {localizedIn(testimonial.context, locale)}
                    </span>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </SiteSection>
      ) : null}

      {props.page.faq.length > 0 ? (
        <SiteSection
          action={null}
          className=""
          eyebrow={null}
          id="faq"
          title={m.site_faq_title({}, { locale })}
        >
          <div className="flex flex-col border-t border-site-line">
            {props.page.faq.map((entry, index) => (
              <details
                className="site-faq group border-b border-site-line"
                key={`${index}-${entry.question.en}`}
              >
                <summary className="flex items-center justify-between gap-6 py-5 text-lg font-bold">
                  {localizedIn(entry.question, locale)}
                  <PlusIcon aria-hidden="true" className="site-faq-icon size-5 shrink-0" />
                </summary>
                <p className="max-w-3xl pb-6 leading-relaxed text-site-muted">
                  {localizedIn(entry.answer, locale)}
                </p>
              </details>
            ))}
          </div>
        </SiteSection>
      ) : null}

      <VisitSection locale={locale} studio={studio} />
    </div>
  );
}

/** Where the studio is, how to find the door, and how to reach the coach. */
function VisitSection(props: { locale: Locale; studio: PublicStudio }) {
  const locale = props.locale;
  const studio = props.studio;
  const location = studio.location;
  const contact = studio.contact;
  if (!location && !contact.email && !contact.phone && !contact.instagram) {
    return null;
  }
  const directions = location ? localizedIn(location.directions, locale) : "";
  return (
    <SiteSection
      action={null}
      className=""
      eyebrow={null}
      id="visit"
      title={m.site_visit_title({}, { locale })}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {location ? (
          <div className="site-card flex flex-col gap-5 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <MapPinIcon
                aria-hidden="true"
                className="mt-1 size-5 shrink-0 text-site-accent-ink"
              />
              <address className="flex flex-col text-lg not-italic">
                <span className="font-bold">{location.venueName}</span>
                <span>{location.street}</span>
                <span>{[location.postcode, location.city].filter(Boolean).join(" ")}</span>
              </address>
            </div>
            {directions ? (
              <div className="flex flex-col gap-1.5 border-t border-site-line pt-5">
                <span className="site-label text-site-muted">
                  {m.site_visit_directions({}, { locale })}
                </span>
                <p className="leading-relaxed">{directions}</p>
              </div>
            ) : null}
            <a
              aria-label={`${m.site_visit_map({}, { locale })}: ${addressLine(location)}`}
              className="site-ghost self-start"
              href={mapUrl(location)}
              rel="noreferrer"
              target="_blank"
            >
              {m.site_visit_map({}, { locale })}
            </a>
          </div>
        ) : null}
        <div className="site-card flex flex-col gap-4 p-6 sm:p-8">
          <span className="site-label text-site-muted">{m.site_contact_title({}, { locale })}</span>
          <ul className="flex flex-col gap-3 text-lg">
            {contact.email ? (
              <li>
                <a
                  className="inline-flex items-center gap-3 hover:underline"
                  href={mailtoHref(contact.email)}
                >
                  <MailIcon aria-hidden="true" className="size-5 text-site-accent-ink" />
                  {contact.email}
                </a>
              </li>
            ) : null}
            {contact.phone ? (
              <li>
                <a
                  className="inline-flex items-center gap-3 hover:underline"
                  href={`tel:${contact.phone.replaceAll(/\s/g, "")}`}
                >
                  <PhoneIcon aria-hidden="true" className="size-5 text-site-accent-ink" />
                  {contact.phone}
                </a>
              </li>
            ) : null}
            {contact.instagram ? (
              <li>
                <a
                  className="inline-flex items-center gap-3 hover:underline"
                  href={`https://instagram.com/${contact.instagram}`}
                  rel="noreferrer"
                  target="_blank"
                >
                  <AtSignIcon aria-hidden="true" className="size-5 text-site-accent-ink" />
                  {m.site_contact_instagram({ handle: contact.instagram }, { locale })}
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </SiteSection>
  );
}
