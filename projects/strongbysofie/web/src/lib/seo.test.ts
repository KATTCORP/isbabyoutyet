import { describe, expect, it } from "vitest";
import { z } from "zod";

import { robotsTxt, sitemapXml } from "@/lib/robots";
import { courseShareMeta, homeLinks, homeMeta, homeScripts } from "@/lib/seo";
import type { HeadMetaTag, ShareImage } from "@/lib/seo";

const ORIGIN = "https://example.test";

const HOME_IMAGE = {
  alt: "Strong by Sofie: kommande kurser i Malmö, Mammaträning vår.",
  path: "/og/home/sv-abc123",
} as const satisfies ShareImage;

function contentIn(tags: ReadonlyArray<HeadMetaTag>, key: string) {
  for (const tag of tags) {
    if (("property" in tag && tag.property === key) || ("name" in tag && tag.name === key)) {
      return tag.content;
    }
  }
  return null;
}

function contentOf(key: string) {
  for (const tag of homeMeta(ORIGIN, HOME_IMAGE)) {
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
  return structuredDataSchema.parse(JSON.parse(homeScripts(ORIGIN)[0]?.children ?? ""));
}

describe("home page head", () => {
  it("files the page under this deployment's own address", () => {
    expect(homeLinks(ORIGIN)).toEqual([{ href: `${ORIGIN}/`, rel: "canonical" }]);
    expect(contentOf("og:url")).toBe(`${ORIGIN}/`);
  });

  it("gives shared links the courses' share image as a whole URL, with its size and words", () => {
    expect(contentOf("og:image")).toBe(`${ORIGIN}/og/home/sv-abc123`);
    expect(contentOf("twitter:image")).toBe(contentOf("og:image"));
    expect(contentOf("og:image:type")).toBe("image/png");
    expect(contentOf("og:image:width")).toBe("1200");
    expect(contentOf("og:image:height")).toBe("630");
    expect(contentOf("og:image:alt")).toBe(HOME_IMAGE.alt);
    expect(contentOf("twitter:card")).toBe("summary_large_image");
  });

  it("keeps the fixed photo for search engines' picture of the business", () => {
    expect(homeScripts(ORIGIN)[0]?.children).toContain(`${ORIGIN}/photos/og.jpg`);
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
});

describe("booking page sharing", () => {
  const tags = courseShareMeta(ORIGIN, {
    description: "Sex veckor med grunderna i thaiboxning.",
    image: { alt: "Mammaträning vår", path: "/og/course/mammatraning-var-2027/sv-abc123" },
    slug: "mammatraning-var-2027",
    title: "Mammaträning vår",
  });

  it("shows the course's own name, words and image", () => {
    expect(contentIn(tags, "og:url")).toBe(`${ORIGIN}/book/mammatraning-var-2027`);
    expect(contentIn(tags, "og:title")).toBe("Mammaträning vår · Strong by Sofie");
    expect(contentIn(tags, "og:description")).toBe("Sex veckor med grunderna i thaiboxning.");
    expect(contentIn(tags, "og:image")).toBe(`${ORIGIN}/og/course/mammatraning-var-2027/sv-abc123`);
    expect(contentIn(tags, "twitter:image")).toBe(contentIn(tags, "og:image"));
  });

  it("leaves the page's title and noindex to the page", () => {
    expect(tags.some((tag) => "title" in tag)).toBe(false);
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
          !/^\/(\$|sitemap\.xml|assets\/|photos\/|og\/|book\/|_vercel\/image|[\w-]+\.(svg|png))$/.test(
            path,
          ),
      ),
    ).toEqual([]);
  });

  it("names no page but the home page and the booking pages a link is shared to", () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/admin|auth|designs|api|calendar|booking/);
  });

  it("lists the home page in the sitemap", () => {
    expect(sitemapXml(ORIGIN)).toContain(`<loc>${ORIGIN}/</loc>`);
  });
});
