/**
 * `robots.txt` and `sitemap.xml`. Crawling stays allowed everywhere, so
 * crawlers can read the `noindex` every page but `/` carries
 * (`launch-gate.ts`); the sitemap lists only the front page.
 */
import { siteUrl } from "@/lib/site";

/** @internal exported for tests */
export function robotsTxt() {
  return ["User-agent: *", "Allow: /", "", `Sitemap: ${siteUrl}/sitemap.xml`, ""].join("\n");
}

/** @internal exported for tests */
export function sitemapXml() {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${siteUrl}/</loc></url>`,
    "</urlset>",
    "",
  ].join("\n");
}

function crawlFile(body: string, contentType: string) {
  return new Response(body, {
    headers: { "Cache-Control": "public, max-age=3600", "Content-Type": contentType },
  });
}

export function robotsResponse() {
  return crawlFile(robotsTxt(), "text/plain; charset=utf-8");
}

export function sitemapResponse() {
  return crawlFile(sitemapXml(), "application/xml; charset=utf-8");
}
