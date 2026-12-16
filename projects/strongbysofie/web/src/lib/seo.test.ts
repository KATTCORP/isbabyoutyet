import { describe, expect, it } from "vitest";
import { z } from "zod";

import { COURSE_INFO } from "@/lib/course-info";
import { robotsTxt, sitemapXml } from "@/lib/robots";
import { homeLinks, homeMeta, homeScripts } from "@/lib/seo";

const ORIGIN = "https://example.test";

function contentOf(key: string) {
  for (const tag of homeMeta(ORIGIN)) {
    if (("property" in tag && tag.property === key) || ("name" in tag && tag.name === key)) {
      return tag.content;
    }
  }
  return null;
}

const structuredDataSchema = z.object({
  "@context": z.string(),
  "@graph": z.array(
    z.object({
      makesOffer: z.array(z.object({ price: z.number(), priceCurrency: z.string() })).optional(),
      url: z.string(),
    }),
  ),
});

/** The JSON-LD script's contents, read back the way a crawler would. */
function structuredData() {
  return structuredDataSchema.parse(JSON.parse(homeScripts(ORIGIN)[0]?.children ?? ""));
}

describe("home page head", () => {
  it("files the page under this deployment's own address", () => {
    expect(homeLinks(ORIGIN)).toEqual([{ href: `${ORIGIN}/`, rel: "canonical" }]);
    expect(contentOf("og:url")).toBe(`${ORIGIN}/`);
  });

  it("gives shared links a whole image URL, with its size", () => {
    expect(contentOf("og:image")).toBe(`${ORIGIN}/photos/og.jpg`);
    expect(contentOf("twitter:image")).toBe(contentOf("og:image"));
    expect(contentOf("og:image:width")).toBe("1200");
    expect(contentOf("og:image:height")).toBe("630");
  });

  it("writes the structured data as JSON a crawler can parse, on this address", () => {
    const script = homeScripts(ORIGIN)[0];

    expect(script?.type).toBe("application/ld+json");
    expect(structuredData()["@context"]).toBe("https://schema.org");
    expect(structuredData()["@graph"].map((node) => node.url)).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/`,
    ]);
  });

  it("offers every price of every course in the structured data, in SEK", () => {
    const offers = structuredData()["@graph"].flatMap((node) => node.makesOffer ?? []);
    const prices = COURSE_INFO.flatMap((info) => info.prices.map((price) => price.amountSek));

    expect(offers.map((offer) => offer.price)).toEqual(prices);
    expect(new Set(offers.map((offer) => offer.priceCurrency))).toEqual(new Set(["SEK"]));
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("lets crawlers in, keeps them out of admin and sign-in, and names the sitemap", () => {
    const lines = robotsTxt(ORIGIN).split("\n");

    expect(lines).toContain("Allow: /");
    expect(lines).toContain("Disallow: /admin");
    expect(lines).toContain("Disallow: /auth/");
    expect(lines).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
  });

  it("leaves the design proposals fetchable, so their noindex can be read", () => {
    expect(robotsTxt(ORIGIN)).not.toContain("/designs");
  });

  it("lists the home page in the sitemap", () => {
    expect(sitemapXml(ORIGIN)).toContain(`<loc>${ORIGIN}/</loc>`);
  });
});
