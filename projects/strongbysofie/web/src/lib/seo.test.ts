import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";

import { robotsTxt } from "@/lib/robots";
import { courseHead, homeHead } from "@/lib/seo";
import type { PageHead, ShareImage } from "@/lib/seo";

const ORIGIN = "https://example.test";

const HOME_IMAGE = {
  alt: "Strong by Sofie: kommande kurser i Malmö, Mammaträning vår.",
  path: "/og/home/sv-abc123",
} as const satisfies ShareImage;

const HOME = homeHead(ORIGIN, { image: HOME_IMAGE, upcomingSlugs: [] });

function placeholder(slug: string): PublicCourse {
  const course = PLACEHOLDER_COURSES.find((candidate) => candidate.slug === slug);
  if (!course) {
    throw new Error(`no placeholder ${slug}`);
  }
  return course;
}

function contentOf(head: PageHead, key: string) {
  for (const tag of head.meta) {
    if (("property" in tag && tag.property === key) || ("name" in tag && tag.name === key)) {
      return tag.content;
    }
  }
  return null;
}

describe("home page head", () => {
  it("files the page under this deployment's own address", () => {
    expect(HOME.links).toEqual([{ href: `${ORIGIN}/`, rel: "canonical" }]);
    expect(contentOf(HOME, "og:url")).toBe(`${ORIGIN}/`);
    expect(contentOf(HOME, "robots")).toBe("max-image-preview:large");
  });

  it("gives shared links the courses' share image as a whole URL, with its size and words", () => {
    expect(contentOf(HOME, "og:image")).toBe(`${ORIGIN}/og/home/sv-abc123`);
    expect(contentOf(HOME, "twitter:image")).toBe(contentOf(HOME, "og:image"));
    expect(contentOf(HOME, "og:image:type")).toBe("image/png");
    expect(contentOf(HOME, "og:image:width")).toBe("1200");
    expect(contentOf(HOME, "og:image:height")).toBe("630");
    expect(contentOf(HOME, "og:image:alt")).toBe(HOME_IMAGE.alt);
  });
});

describe("course page head", () => {
  const course = placeholder("mammatraning-var-2027");
  const head = courseHead(ORIGIN, { course, locale: "sv", today: "2026-12-26" });

  it("says the same in search results and shared links, under the course's own address", () => {
    const title = "Mammaträning vår i Malmö · Strong by Sofie";
    const address = `${ORIGIN}/book/mammatraning-var-2027`;

    expect(head.links).toEqual([{ href: address, rel: "canonical" }]);
    expect(contentOf(head, "og:url")).toBe(address);
    expect(head.meta).toContainEqual({ title });
    expect(contentOf(head, "og:title")).toBe(title);
    expect(contentOf(head, "description")).toMatch(/^Tis & tors 10:00 · Start 19 jan\./);
    expect(contentOf(head, "og:description")).toBe(contentOf(head, "description"));
    expect(contentOf(head, "og:image")).toMatch(
      /^https:\/\/example\.test\/og\/course\/mammatraning-var-2027\/sv-/,
    );
    expect(contentOf(head, "twitter:image")).toBe(contentOf(head, "og:image"));
  });

  it("lets search engines list a course, full or not, until it is over", () => {
    const full = placeholder("mammatraning-host-2026");
    const robotsOf = (shown: PublicCourse, today: string) =>
      contentOf(courseHead(ORIGIN, { course: shown, locale: "sv", today }), "robots");

    expect(contentOf(head, "robots")).toBe("max-image-preview:large");
    // Its last class is on 17 December.
    expect(robotsOf(full, "2026-12-17")).toBe("max-image-preview:large");
    expect(robotsOf(full, "2026-12-18")).toBe("noindex, follow");
    expect(robotsOf({ ...course, status: "closed" }, "2026-12-01")).toBe("noindex, follow");
  });
});

describe("robots.txt", () => {
  it("opens only the home page, the courses, the sitemap and the files they are drawn with", () => {
    const lines = robotsTxt(ORIGIN).split("\n");

    expect(lines).toContain("Disallow: /");
    expect(lines).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    expect(lines.filter((line) => line.startsWith("Allow: ")).map((line) => line.slice(7))).toEqual(
      [
        "/$",
        // A tagged link to the home page (`/?utm_source=…`).
        "/?",
        "/sitemap.xml",
        "/assets/",
        "/photos/",
        "/og/",
        "/book/",
        "/_vercel/image",
        "/favicon.svg",
        "/apple-touch-icon.png",
      ],
    );
  });

  it("names no private page", () => {
    expect(robotsTxt(ORIGIN)).not.toMatch(/admin|auth|api|calendar|booking/);
  });
});
