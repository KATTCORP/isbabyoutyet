/**
 * Search and sharing tags for studio pages: title, description, Open Graph,
 * the canonical URL on the studio's handle, and JSON-LD for the business
 * and its next sessions. A studio still on its placeholder id is kept out
 * of search results (the address is temporary); old handles and claimed
 * placeholder ids never render, they redirect.
 */
import type { PublicSession, PublicStudio } from "@marvetta/backend/convex/publicDto";

import { localizedIn } from "@/lib/format";
import { noIndexMeta } from "@/lib/robots";
import { siteUrl } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const ogLocales = { "en-GB": "en_GB", sv: "sv_SE" } as const satisfies Record<Locale, string>;

/** What a studio page's `head` needs, computed by its loader. */
export type StudioHeadInput = {
  description: string;
  /** Under the studio's slug: `""` for the home page, `/schedule`, `/{offeringId}`. */
  path: string;
  studio: Pick<PublicStudio, "handle" | "name" | "slug">;
  title: string;
};

type MetaTag = { content: string; name: string } | { content: string; property: string };
type HeadTags = {
  links: Array<{ href: string; rel: string }>;
  meta: Array<MetaTag | { title: string } | { "script:ld+json": StudioJsonLd }>;
};

/** A studio page's title, description, Open Graph tags and canonical link. */
export function studioHead(
  input: StudioHeadInput & { jsonLd: StudioJsonLd | null; locale: Locale },
): HeadTags {
  const url = `${siteUrl}/${input.studio.slug}${input.path}`;
  const meta: HeadTags["meta"] = [
    { title: input.title },
    { content: input.description, name: "description" },
    { content: input.studio.name, property: "og:site_name" },
    { content: input.title, property: "og:title" },
    { content: input.description, property: "og:description" },
    { content: "website", property: "og:type" },
    { content: url, property: "og:url" },
    { content: ogLocales[input.locale], property: "og:locale" },
    { content: "summary", name: "twitter:card" },
  ];
  if (input.studio.handle === null) {
    meta.push(...noIndexMeta());
  }
  if (input.jsonLd) {
    meta.push({ "script:ld+json": input.jsonLd });
  }
  return { links: [{ href: url, rel: "canonical" }], meta };
}

/** The studio's tagline, else its "about", else a sentence about booking with it. */
export function studioDescription(opts: { locale: Locale; studio: PublicStudio }): string {
  const studio = opts.studio;
  return (
    localizedIn(studio.tagline, opts.locale) ||
    localizedIn(studio.about, opts.locale) ||
    m.site_meta_description({ studio: studio.name }, { locale: opts.locale })
  );
}

type JsonLdAddress = {
  "@type": "PostalAddress";
  addressLocality: string;
  postalCode: string;
  streetAddress: string;
};
type JsonLdPlace = { "@type": "Place"; address: JsonLdAddress | undefined; name: string };
type JsonLdEvent = {
  "@type": "Event";
  endDate: string;
  eventAttendanceMode: string;
  eventStatus: string;
  location: JsonLdPlace;
  name: string;
  offers: {
    "@type": "Offer";
    availability: string;
    price: string;
    priceCurrency: string;
    url: string;
  };
  startDate: string;
};

/** A studio as schema.org sees it; JSON drops the `undefined` fields. */
export type StudioJsonLd = {
  "@context": "https://schema.org";
  "@type": "SportsActivityLocation";
  address: JsonLdAddress | undefined;
  description: string;
  email: string | undefined;
  event: Array<JsonLdEvent>;
  name: string;
  telephone: string | undefined;
  url: string;
};

/** The studio as a schema.org business, with its next sessions as events. */
export function studioJsonLd(opts: {
  locale: Locale;
  sessions: ReadonlyArray<PublicSession>;
  studio: PublicStudio;
}): StudioJsonLd {
  const studio = opts.studio;
  const url = `${siteUrl}/${studio.slug}`;
  const location = studio.location;
  const address: JsonLdAddress | undefined = location
    ? {
        "@type": "PostalAddress",
        addressLocality: location.city,
        postalCode: location.postcode,
        streetAddress: location.street,
      }
    : undefined;
  const place: JsonLdPlace = {
    "@type": "Place",
    address,
    name: location?.venueName || studio.name,
  };
  return {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    address,
    description: studioDescription(opts),
    email: studio.contact.email ?? undefined,
    event: opts.sessions.map((session): JsonLdEvent => ({
      "@type": "Event",
      endDate: new Date(session.endsAt).toISOString(),
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus:
        session.availability === "cancelled"
          ? "https://schema.org/EventCancelled"
          : "https://schema.org/EventScheduled",
      location: place,
      name: localizedIn(session.title, opts.locale),
      offers: {
        "@type": "Offer",
        availability:
          session.availability === "open"
            ? "https://schema.org/InStock"
            : "https://schema.org/SoldOut",
        price: (session.priceOre / 100).toFixed(2),
        priceCurrency: studio.currency,
        url: `${url}/${session.offeringId}`,
      },
      startDate: new Date(session.startsAt).toISOString(),
    })),
    name: studio.name,
    telephone: studio.contact.phone ?? undefined,
    url,
  };
}
