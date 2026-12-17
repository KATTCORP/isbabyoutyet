import type { CourseVenue } from "@strongbysofie/backend/src/courses";

import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { absoluteUrl } from "@/lib/site-url";
import { m } from "@/paraglide/messages";

/** The picture a shared link shows: the logo, the line and the group cheering. */
const SHARE_IMAGE = {
  height: 630,
  path: "/photos/og.jpg",
  width: 1200,
} as const satisfies ShareImage;

type ShareImage = {
  readonly height: number;
  readonly path: string;
  readonly width: number;
};

type HeadMeta =
  | { readonly content: string; readonly name: string }
  | { readonly content: string; readonly property: string }
  | { readonly title: string };

type HeadScript = {
  readonly children: string;
  readonly type: string;
};

/** schema.org's `WebSite`: the site's name and address. */
type WebSiteNode = {
  readonly "@id": string;
  readonly "@type": "WebSite";
  readonly name: string;
  readonly url: string;
};

/** schema.org's `SportsActivityLocation`: Strong by Sofie as a place to train. */
type BusinessNode = {
  readonly "@id": string;
  readonly "@type": "SportsActivityLocation";
  readonly address: {
    readonly "@type": "PostalAddress";
    readonly addressCountry: "SE";
    readonly addressLocality: string;
    readonly streetAddress: string;
  };
  /** The gym whose floor the classes use. */
  readonly containedInPlace: {
    readonly "@type": "SportsActivityLocation";
    readonly name: string;
  };
  readonly description: string;
  readonly email: string;
  readonly image: string;
  readonly name: string;
  readonly sameAs: ReadonlyArray<string>;
  readonly url: string;
};

type StructuredData = {
  readonly "@context": "https://schema.org";
  readonly "@graph": readonly [WebSiteNode, BusinessNode];
};

type HeadLink = {
  readonly href: string;
  readonly rel: string;
};

/**
 * The home page as search engines read it (schema.org): the site, and
 * Strong by Sofie as a place to train, where it is (the default venue) and
 * how to reach Sofie.
 */
function homeStructuredData(origin: string, venue: CourseVenue): StructuredData {
  const home = absoluteUrl("/", origin);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": `${home}#website`,
        "@type": "WebSite",
        name: m.app_name(),
        url: home,
      },
      {
        "@id": `${home}#business`,
        "@type": "SportsActivityLocation",
        address: {
          "@type": "PostalAddress",
          addressCountry: "SE",
          addressLocality: venue.city,
          streetAddress: venue.address,
        },
        containedInPlace: { "@type": "SportsActivityLocation", name: venue.name },
        description: m.home_meta_description(),
        email: CONTACT_EMAIL,
        image: absoluteUrl(SHARE_IMAGE.path, origin),
        name: m.app_name(),
        sameAs: [INSTAGRAM_URL],
        url: home,
      },
    ],
  };
}

/**
 * The home page's `<meta>` tags: its own title and description, and how a
 * shared link looks (Open Graph, which most apps read, and Twitter's card).
 */
export function homeMeta(origin: string): ReadonlyArray<HeadMeta> {
  const image = absoluteUrl(SHARE_IMAGE.path, origin);
  return [
    { title: m.home_meta_title() },
    { content: m.home_meta_description(), name: "description" },
    { content: "website", property: "og:type" },
    { content: absoluteUrl("/", origin), property: "og:url" },
    { content: m.home_meta_title(), property: "og:title" },
    { content: m.home_meta_description(), property: "og:description" },
    { content: image, property: "og:image" },
    { content: String(SHARE_IMAGE.width), property: "og:image:width" },
    { content: String(SHARE_IMAGE.height), property: "og:image:height" },
    { content: m.home_share_image_alt(), property: "og:image:alt" },
    { content: "summary_large_image", name: "twitter:card" },
    { content: m.home_meta_title(), name: "twitter:title" },
    { content: m.home_meta_description(), name: "twitter:description" },
    { content: image, name: "twitter:image" },
    { content: m.home_share_image_alt(), name: "twitter:image:alt" },
  ];
}

/**
 * The structured data as the JSON-LD script tag search engines look for,
 * at `venue`: the default venue (`venues.getDefault`).
 */
export function homeScripts(origin: string, venue: CourseVenue): ReadonlyArray<HeadScript> {
  return [
    {
      // "<" is escaped so no text in the data can ever close the script tag.
      children: JSON.stringify(homeStructuredData(origin, venue)).replaceAll(
        "<",
        String.raw`\u003c`,
      ),
      type: "application/ld+json",
    },
  ];
}

/** The address search engines should file the home page under. */
export function homeLinks(origin: string): ReadonlyArray<HeadLink> {
  return [{ href: absoluteUrl("/", origin), rel: "canonical" }];
}
