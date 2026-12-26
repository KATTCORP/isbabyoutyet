import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";

import { localeAlternates } from "@/lib/address-locale";
import { isTranslated } from "@/lib/course-format";
import { upcomingCourses } from "@/lib/og/share-courses";
import type { ReadPublicCourses } from "@/lib/og/share-image-routes";
import { absoluteUrl, bookPath } from "@/lib/site-url";

export type SitemapRequest = {
  /** Decides which courses are over. */
  readonly now: number;
  readonly origin: string;
};

/**
 * `/sitemap.xml`: the pages search engines may list, the home page and every
 * public course that isn't over, each at its address in every language it is
 * in and naming the others there. The courses are read through a seam (a
 * `ConvexHttpClient`'s `query` in the route, a stub in tests); when that
 * fails so does the request, since a sitemap without its courses would say
 * they are gone.
 */
export async function sitemapRoute(read: ReadPublicCourses, request: SitemapRequest) {
  const courses = await read(api.courses.listPublic, {});
  const pages = [
    { path: "/", translated: true },
    ...upcomingCourses(courses, stockholmDate(request.now)).map((course) => ({
      path: bookPath(course.slug),
      translated: isTranslated(course),
    })),
  ];
  // A path is URL-encoded, so nothing in it needs escaping in XML.
  const urls = pages.flatMap((page) => {
    if (!page.translated) {
      return [`  <url>\n    <loc>${absoluteUrl(page.path, request.origin)}</loc>\n  </url>\n`];
    }
    const alternates = localeAlternates(page.path);
    const links = alternates.map(
      (alternate) =>
        `    <xhtml:link rel="alternate" hreflang="${alternate.hrefLang}" href="${absoluteUrl(alternate.path, request.origin)}"/>\n`,
    );
    return alternates
      .filter((alternate) => alternate.hrefLang !== "x-default")
      .map(
        (alternate) => `  <url>
    <loc>${absoluteUrl(alternate.path, request.origin)}</loc>
${links.join("")}  </url>
`,
      );
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("")}</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
