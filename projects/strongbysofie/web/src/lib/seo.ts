import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";

import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from "@/lib/og/share-courses";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { absoluteUrl } from "@/lib/site-url";
import { m } from "@/paraglide/messages";

/**
 * Strong by Sofie's picture for search engines (schema.org's `image`): the
 * logo, the line and the group cheering. Fixed, unlike the share images.
 */
const BUSINESS_IMAGE_PATH = "/photos/og.jpg";

/** The picture a shared link shows: a drawn share image (`/og/...`) and what it shows, in words. */
export type ShareImage = {
  readonly alt: string;
  /** `homeShareImagePath` or `courseShareImagePath`: its current version. */
  readonly path: string;
};

export type HeadMetaTag =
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
 * Strong by Sofie as a place to train, where it is and how to reach Sofie.
 */
function homeStructuredData(origin: string): StructuredData {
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
          addressLocality: MALMO_MUAY_THAI.city,
          streetAddress: MALMO_MUAY_THAI.address,
        },
        containedInPlace: { "@type": "SportsActivityLocation", name: MALMO_MUAY_THAI.name },
        description: m.home_meta_description(),
        email: CONTACT_EMAIL,
        image: absoluteUrl(BUSINESS_IMAGE_PATH, origin),
        name: m.app_name(),
        sameAs: [INSTAGRAM_URL],
        url: home,
      },
    ],
  };
}

/** What a shared link to one page shows. */
type SharedPage = {
  readonly description: string;
  readonly image: ShareImage;
  /** The page's own path. */
  readonly path: string;
  readonly title: string;
};

/** How a shared link looks: Open Graph, which most apps read, and Twitter's card. */
function shareMeta(origin: string, page: SharedPage): ReadonlyArray<HeadMetaTag> {
  const image = absoluteUrl(page.image.path, origin);
  return [
    { content: "website", property: "og:type" },
    { content: absoluteUrl(page.path, origin), property: "og:url" },
    { content: page.title, property: "og:title" },
    { content: page.description, property: "og:description" },
    { content: image, property: "og:image" },
    { content: "image/png", property: "og:image:type" },
    { content: String(SHARE_IMAGE_WIDTH), property: "og:image:width" },
    { content: String(SHARE_IMAGE_HEIGHT), property: "og:image:height" },
    { content: page.image.alt, property: "og:image:alt" },
    { content: "summary_large_image", name: "twitter:card" },
    { content: page.title, name: "twitter:title" },
    { content: page.description, name: "twitter:description" },
    { content: image, name: "twitter:image" },
    { content: page.image.alt, name: "twitter:image:alt" },
  ];
}

/**
 * The home page's `<meta>` tags: its own title and description, and how a
 * shared link looks, with the courses coming up in its image.
 */
export function homeMeta(origin: string, image: ShareImage): ReadonlyArray<HeadMetaTag> {
  return [
    { title: m.home_meta_title() },
    { content: m.home_meta_description(), name: "description" },
    ...shareMeta(origin, {
      description: m.home_meta_description(),
      image,
      path: "/",
      title: m.home_meta_title(),
    }),
  ];
}

/** A course's booking page as a shared link shows it: its name, its words and its own image. */
export type CourseShare = {
  readonly description: string;
  readonly image: ShareImage;
  readonly slug: string;
  readonly title: string;
};

/** A booking page's sharing tags (the page's title and `noindex` are its own). */
export function courseShareMeta(origin: string, course: CourseShare): ReadonlyArray<HeadMetaTag> {
  return shareMeta(origin, {
    description: course.description,
    image: course.image,
    path: `/book/${encodeURIComponent(course.slug)}`,
    title: m.og_course_title({ course: course.title }),
  });
}

/** The structured data as the JSON-LD script tag search engines look for. */
export function homeScripts(origin: string): ReadonlyArray<HeadScript> {
  return [
    {
      // "<" is escaped so no text in the data can ever close the script tag.
      children: JSON.stringify(homeStructuredData(origin)).replaceAll("<", String.raw`\u003c`),
      type: "application/ld+json",
    },
  ];
}

/** The address search engines should file the home page under. */
export function homeLinks(origin: string): ReadonlyArray<HeadLink> {
  return [{ href: absoluteUrl("/", origin), rel: "canonical" }];
}
