import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";
import { z } from "zod";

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
  "@graph": z.array(z.object({ url: z.string() })),
});

/** The JSON-LD script's contents, read back the way a crawler would. */
function structuredData() {
  return structuredDataSchema.parse(
    JSON.parse(homeScripts(ORIGIN, MALMO_MUAY_THAI)[0]?.children ?? ""),
  );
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
    const script = homeScripts(ORIGIN, MALMO_MUAY_THAI)[0];

    expect(script?.type).toBe("application/ld+json");
    expect(structuredData()["@context"]).toBe("https://schema.org");
    expect(structuredData()["@graph"].map((node) => node.url)).toEqual([
      `${ORIGIN}/`,
      `${ORIGIN}/`,
    ]);
  });
});

describe("home page structured data", () => {
  it("names the default venue as where the training is", () => {
    const venue: CourseVenue = { address: "Bergsgatan 20", city: "Lund", name: "Lunds Muay Thai" };
    const text = homeScripts(ORIGIN, venue)[0]?.children ?? "";

    expect(JSON.parse(text)["@graph"][1]).toMatchObject({
      address: { addressLocality: "Lund", streetAddress: "Bergsgatan 20" },
      containedInPlace: { name: "Lunds Muay Thai" },
    });
  });
});

describe("robots.txt and sitemap.xml", () => {
  it("opens only the home page, the sitemap and the files the page is drawn with", () => {
    const lines = robotsTxt(ORIGIN).split("\n");

    expect(lines).toContain("Disallow: /");
    expect(lines).toContain("Allow: /$");
    expect(lines).toContain("Allow: /sitemap.xml");
    expect(lines).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    const allowed = lines.filter((line) => line.startsWith("Allow: ")).map((line) => line.slice(7));
    expect(
      allowed.filter(
        (path) =>
          !/^\/(\$|sitemap\.xml|assets\/|photos\/|_vercel\/image|[\w-]+\.(svg|png))$/.test(path),
      ),
    ).toEqual([]);
  });

  it("names no page but the home page", () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/admin|auth|designs|api|calendar|book/);
  });

  it("lists the home page in the sitemap", () => {
    expect(sitemapXml(ORIGIN)).toContain(`<loc>${ORIGIN}/</loc>`);
  });
});
