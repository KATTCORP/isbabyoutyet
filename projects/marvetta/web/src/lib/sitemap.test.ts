import { api } from "@marvetta/backend/convex/_generated/api";
import { ConvexHttpClient } from "convex/browser";
import { getFunctionName } from "convex/server";
import { expect, test, vi } from "vitest";

import { HELP_ARTICLES } from "@/content/help";
import { MARKETING_PATHS, serveSitemap, sitemapResponse, sitemapXml } from "@/lib/sitemap";

function locs(xml: string): Array<string> {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1] ?? "");
}

test("the sitemap lists the marketing pages, every help article and each studio", () => {
  const xml = sitemapXml(["kraftmuaythai", "norrsken-studio"]);
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  const urls = locs(xml);
  expect(urls[0]).toBe("https://marvetta.com");
  expect(urls).toContain("https://marvetta.com/pricing");
  expect(urls).toContain("https://marvetta.com/help/waiting-lists");
  expect(urls.slice(-2)).toEqual([
    "https://marvetta.com/kraftmuaythai",
    "https://marvetta.com/norrsken-studio",
  ]);
  expect(urls).toHaveLength(MARKETING_PATHS.length + HELP_ARTICLES.length + 2);
});

test("addresses are escaped for XML", () => {
  expect(sitemapXml(["a&b"])).toContain("<loc>https://marvetta.com/a&amp;b</loc>");
  expect(sitemapXml(['"<x>'])).toContain("/&quot;&lt;x&gt;</loc>");
});

test("without the studio list, the sitemap still has the marketing pages", async () => {
  const response = await sitemapResponse(async () => {
    throw new Error("backend down");
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
  expect(locs(await response.text())).toHaveLength(MARKETING_PATHS.length + HELP_ARTICLES.length);
});

test("the route reads the studios' handles from Convex", async () => {
  const query = vi.spyOn(ConvexHttpClient.prototype, "query").mockResolvedValue(["kraftmuaythai"]);

  const response = await serveSitemap({ gated: false });

  expect(getFunctionName(query.mock.calls[0]![0])).toBe(
    getFunctionName(api.publicStudio.sitemapHandles),
  );
  expect(await response.text()).toContain("<loc>https://marvetta.com/kraftmuaythai</loc>");
  query.mockRestore();
});

test("while gated, the sitemap lists only the front page and doesn't ask Convex", async () => {
  const query = vi.spyOn(ConvexHttpClient.prototype, "query");

  const xml = await (await serveSitemap({ gated: true })).text();

  expect(locs(xml)).toEqual(["https://marvetta.com"]);
  expect(query).not.toHaveBeenCalled();
  query.mockRestore();
});
