/**
 * Search and sharing tags for the marketing pages: title, description,
 * Open Graph (with the shared card image) and one canonical URL per page.
 * The language is a cookie, not a path, so each page has one URL.
 */
import { siteUrl } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

const ogLocales = { "en-GB": "en_GB", sv: "sv_SE" } as const satisfies Record<Locale, string>;

/** The 1200×630 card every marketing page shares (`public/og.png`). */
const OG_IMAGE_PATH = "/og.png";

type MetaTag = { content: string; name: string } | { content: string; property: string };

export type MarketingHead = {
  links: Array<{ href: string; rel: string }>;
  meta: Array<MetaTag | { title: string }>;
};

/** A marketing page's head tags; `path` is `""` for the home page, else `/pricing`. */
export function marketingHead(input: {
  description: string;
  locale: Locale;
  path: string;
  title: string;
}): MarketingHead {
  const url = `${siteUrl}${input.path}`;
  const image = `${siteUrl}${OG_IMAGE_PATH}`;
  return {
    links: [{ href: url, rel: "canonical" }],
    meta: [
      { title: input.title },
      { content: input.description, name: "description" },
      { content: m.app_name(), property: "og:site_name" },
      { content: input.title, property: "og:title" },
      { content: input.description, property: "og:description" },
      { content: "website", property: "og:type" },
      { content: url, property: "og:url" },
      { content: image, property: "og:image" },
      { content: "1200", property: "og:image:width" },
      { content: "630", property: "og:image:height" },
      { content: m.mk_og_image_alt(), property: "og:image:alt" },
      { content: ogLocales[input.locale], property: "og:locale" },
      ...locales
        .filter((other) => other !== input.locale)
        .map((other) => ({ content: ogLocales[other], property: "og:locale:alternate" })),
      { content: "summary_large_image", name: "twitter:card" },
      { content: image, name: "twitter:image" },
    ],
  };
}

/** "Pricing · Marvetta". */
export function pageTitle(title: string): string {
  return m.mk_page_title({ page: title });
}
