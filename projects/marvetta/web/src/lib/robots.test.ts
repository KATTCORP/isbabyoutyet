import { expect, test } from "vitest";

import { noIndexMeta, privatePageHeaders, robotsResponse, robotsTxt } from "@/lib/robots";

test("private pages stay out of search results and shared caches", () => {
  expect(noIndexMeta()).toEqual([{ content: "noindex, nofollow", name: "robots" }]);
  expect(privatePageHeaders()).toEqual({
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow",
  });
});

test("robots.txt lets crawlers in, so they can read each page's noindex", async () => {
  const text = robotsTxt();
  expect(text).toBe("User-agent: *\nAllow: /\n\nSitemap: https://marvetta.com/sitemap.xml\n");
  expect(text).not.toContain("Disallow");
  const response = robotsResponse();
  expect(response.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
  expect(await response.text()).toBe(text);
});
