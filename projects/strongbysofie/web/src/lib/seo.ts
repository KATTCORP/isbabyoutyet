import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { localeAlternates, localizedPath } from "@/lib/address-locale";
import type { LocaleAlternate } from "@/lib/address-locale";
import { isTranslated } from "@/lib/course-format";
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from "@/lib/og/share-courses";
import type { CourseShare } from "@/lib/og/share-courses";
import { absoluteUrl, bookPath } from "@/lib/site-url";
import { courseStructuredData, homeStructuredData } from "@/lib/structured-data";
import type { HeadScript } from "@/lib/structured-data";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The picture a shared link shows: a drawn share image (`/og/...`) and what it shows, in words. */
export type ShareImage = {
  readonly alt: string;
  /** `homeShareImagePath` or `courseShareImagePath`: its current version. */
  readonly path: string;
};

type HeadMetaTag =
  | { readonly content: string; readonly name: string }
  | { readonly content: string; readonly property: string }
  | { readonly title: string };

type HeadLink = {
  readonly href: string;
  /** Of an `alternate`: the language of the page there. */
  readonly hrefLang: string | undefined;
  readonly rel: string;
};

/** Each language as Open Graph names it. */
export const OG_LOCALES = {
  en: "en_GB",
  sv: "sv_SE",
} as const satisfies Record<Locale, string>;

/** What a page puts in `<head>`. */
export type PageHead = {
  links: Array<HeadLink>;
  meta: Array<HeadMetaTag>;
  scripts: Array<HeadScript>;
};

/** Indexable, and a result may show the page's picture large. */
const INDEX_META: HeadMetaTag = { content: "max-image-preview:large", name: "robots" };

/**
 * A course that is over stays out of search results, so a search finds one
 * that can still be booked. Its links still count.
 */
const OVER_META: HeadMetaTag = { content: "noindex, follow", name: "robots" };

/** What search results and a shared link to one page show. */
type PageText = {
  /** Its addresses in each language, itself included; empty when there is only the one. */
  readonly alternates: ReadonlyArray<LocaleAlternate>;
  readonly description: string;
  readonly image: ShareImage;
  /** The language the page is in. */
  readonly locale: Locale;
  /** The page's own path, in its language. */
  readonly path: string;
  readonly title: string;
};

/** The address search engines file a page under, and its address in every language. */
function pageLinks(origin: string, page: Pick<PageText, "alternates" | "path">): Array<HeadLink> {
  return [
    { href: absoluteUrl(page.path, origin), hrefLang: undefined, rel: "canonical" },
    ...page.alternates.map((alternate) => ({
      href: absoluteUrl(alternate.path, origin),
      hrefLang: alternate.hrefLang,
      rel: "alternate",
    })),
  ];
}

/**
 * A page's title and description, and how a shared link to it looks: Open
 * Graph, which most apps read, and Twitter's card.
 */
function pageMeta(origin: string, page: PageText): ReadonlyArray<HeadMetaTag> {
  const image = absoluteUrl(page.image.path, origin);
  return [
    { title: page.title },
    { content: page.description, name: "description" },
    { content: "website", property: "og:type" },
    { content: absoluteUrl(page.path, origin), property: "og:url" },
    // The page's own language is the root route's `og:locale`.
    ...page.alternates.flatMap((alternate) =>
      alternate.hrefLang === "x-default" || alternate.hrefLang === page.locale
        ? []
        : [{ content: OG_LOCALES[alternate.hrefLang], property: "og:locale:alternate" }],
    ),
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

/** What the home page puts in its head. */
export type HomeHeadInput = {
  /** The courses coming up, in its image. */
  readonly image: ShareImage;
  readonly locale: Locale;
};

/** The home page's `<head>`. */
export function homeHead(origin: string, input: HomeHeadInput): PageHead {
  const page: PageText = {
    alternates: localeAlternates("/"),
    description: m.home_meta_description(),
    image: input.image,
    locale: input.locale,
    path: localizedPath("/", input.locale),
    title: m.home_meta_title(),
  };
  return {
    links: pageLinks(origin, page),
    meta: [INDEX_META, ...pageMeta(origin, page)],
    scripts: [homeStructuredData(origin)],
  };
}

/** What a course's page puts in its head. */
export type CourseHeadInput = {
  /** As it stands today (`closedOnceEnded`). */
  readonly course: PublicCourse;
  readonly locale: Locale;
  /** `courseShare`, from the loader. */
  readonly share: CourseShare;
};

/**
 * A course's page: its name and city, when it is and what it costs, and its
 * own image. The address is its current slug's, with no query but the
 * language. A course nobody translated is the same text in both, so its
 * only address is the bare one.
 */
export function courseHead(origin: string, input: CourseHeadInput): PageHead {
  const course = input.course;
  const barePath = bookPath(course.slug);
  const isOver = course.status === "closed";
  const isInEnglish = isTranslated(course);
  const page: PageText = {
    ...input.share,
    // Languages are for pages search engines list.
    alternates: isOver || !isInEnglish ? [] : localeAlternates(barePath),
    locale: input.locale,
    path: isInEnglish ? localizedPath(barePath, input.locale) : barePath,
  };
  return {
    links: pageLinks(origin, page),
    meta: [isOver ? OVER_META : INDEX_META, ...pageMeta(origin, page)],
    scripts: [
      courseStructuredData({
        course,
        imagePath: page.image.path,
        locale: input.locale,
        origin,
        path: page.path,
      }),
    ],
  };
}
