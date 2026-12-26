import type { PublicCourse } from "@strongbysofie/backend/src/courses";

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
  readonly rel: string;
};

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
  readonly description: string;
  readonly image: ShareImage;
  /** The page's own path. */
  readonly path: string;
  readonly title: string;
};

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

/** The home page's `<head>`, with the courses coming up in its image. */
export function homeHead(origin: string, image: ShareImage): PageHead {
  return {
    links: [{ href: absoluteUrl("/", origin), rel: "canonical" }],
    meta: [
      INDEX_META,
      ...pageMeta(origin, {
        description: m.home_meta_description(),
        image,
        path: "/",
        title: m.home_meta_title(),
      }),
    ],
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
 * own image. The address is its current slug's, whatever the query.
 */
export function courseHead(origin: string, input: CourseHeadInput): PageHead {
  const course = input.course;
  const path = bookPath(course.slug);
  return {
    links: [{ href: absoluteUrl(path, origin), rel: "canonical" }],
    meta: [
      course.status === "closed" ? OVER_META : INDEX_META,
      ...pageMeta(origin, { ...input.share, path }),
    ],
    scripts: [
      courseStructuredData({
        course,
        imagePath: input.share.image.path,
        locale: input.locale,
        origin,
      }),
    ],
  };
}
