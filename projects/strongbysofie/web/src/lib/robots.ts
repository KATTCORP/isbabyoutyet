/** Auth and signed-in pages stay out of search results. */
export function noIndexMeta() {
  return [{ content: "noindex, nofollow", name: "robots" }];
}

export function noIndexHeaders() {
  return { "X-Robots-Tag": "noindex, nofollow" } satisfies Record<string, string>;
}

/**
 * `/robots.txt`: crawlers may fetch the pages search engines may list, the
 * home page (with a query too, so a tagged link's canonical address is read)
 * and the courses' pages (`/book/`), the sitemap, the files those pages are
 * drawn with (scripts, styles, photos, icons) and the images a shared link
 * is shown with (`/og/`). Nothing else. It names no other page, so it doesn't
 * advertise where sign-in or admin live. Those pages also say `noindex`
 * themselves.
 */
export function robotsTxt(origin: string) {
  return `User-agent: *
Disallow: /
Allow: /$
Allow: /?
Allow: /sitemap.xml
Allow: /assets/
Allow: /photos/
Allow: /og/
Allow: /book/
Allow: /_vercel/image
Allow: /favicon.svg
Allow: /apple-touch-icon.png

Sitemap: ${origin}/sitemap.xml
`;
}
