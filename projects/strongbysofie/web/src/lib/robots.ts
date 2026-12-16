/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}

/**
 * `/robots.txt`: the home page is for everyone, the sign-in, admin and API
 * paths for no crawler. The design proposals are not listed here: they say
 * `noindex` themselves, which a crawler only sees if it may fetch them.
 */
export function robotsTxt(origin: string) {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /auth/
Disallow: /api/
Disallow: /calendar/

Sitemap: ${origin}/sitemap.xml
`;
}

/** `/sitemap.xml`: the one public page. */
export function sitemapXml(origin: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
  </url>
</urlset>
`;
}
