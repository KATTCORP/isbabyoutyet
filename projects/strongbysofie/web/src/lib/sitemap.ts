import { api } from "@strongbysofie/backend/convex/_generated/api";
import { stockholmDate } from "@strongbysofie/backend/src/timeZone";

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
 * public course that isn't over. The courses are read through a seam (a
 * `ConvexHttpClient`'s `query` in the route, a stub in tests); when that
 * fails so does the request, since a sitemap without its courses would say
 * they are gone.
 */
export async function sitemapRoute(read: ReadPublicCourses, request: SitemapRequest) {
  const courses = await read(api.courses.listPublic, {});
  const paths = [
    "/",
    ...upcomingCourses(courses, stockholmDate(request.now)).map((course) => bookPath(course.slug)),
  ];
  // A path is URL-encoded, so nothing in it needs escaping in XML.
  const urls = paths.map(
    (path) => `  <url>
    <loc>${absoluteUrl(path, request.origin)}</loc>
  </url>
`,
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("")}</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
