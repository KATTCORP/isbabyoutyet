import { expect, test } from "vitest";

import { robotsResponse, robotsTxt, sitemapResponse, sitemapXml } from "@/lib/crawl";

test("robots.txt lets crawlers in, so they can read each page's noindex", () => {
  expect(robotsTxt()).toBe(
    "User-agent: *\nAllow: /\n\nSitemap: https://marvetta.com/sitemap.xml\n",
  );
  expect(robotsTxt()).not.toContain("Disallow");
});

test("the sitemap lists only the front page", () => {
  const xml = sitemapXml();

  expect(xml.match(/<loc>/g)).toHaveLength(1);
  expect(xml).toContain("<loc>https://marvetta.com/</loc>");
});

test("both are cacheable text with the right type", async () => {
  const robots = robotsResponse();
  const sitemap = sitemapResponse();

  expect(robots.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
  expect(sitemap.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
  expect(sitemap.headers.get("Cache-Control")).toBe("public, max-age=3600");
  expect(await robots.text()).toBe(robotsTxt());
});
