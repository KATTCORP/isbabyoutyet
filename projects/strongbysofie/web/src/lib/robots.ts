/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}

/**
 * `/robots.txt`: crawlers may fetch the home page, the sitemap and the files
 * the home page is drawn with (scripts, styles, photos, icons) or shared
 * with (the share images, `/og/`, which Twitter's crawler only fetches when
 * allowed), and nothing else. It names no other page, so it doesn't advertise where sign-in, admin
 * or the design proposals live. Those pages also say `noindex` themselves.
 */
export function robotsTxt(origin: string) {
  return `User-agent: *
Disallow: /
Allow: /$
Allow: /sitemap.xml
Allow: /assets/
Allow: /photos/
Allow: /og/
Allow: /_vercel/image
Allow: /favicon.svg
Allow: /apple-touch-icon.png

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
