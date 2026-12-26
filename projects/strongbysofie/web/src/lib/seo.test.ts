import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { describe, expect, it } from "vitest";

import { courseShare } from "@/lib/og/share-courses";
import type { ShareCardOptions } from "@/lib/og/share-courses";
import { closedOnceEnded } from "@/lib/public-courses";
import { robotsTxt } from "@/lib/robots";
import { courseHead, homeHead } from "@/lib/seo";
import type { PageHead, ShareImage } from "@/lib/seo";
import type { Locale } from "@/paraglide/runtime";

const ORIGIN = "https://example.test";

const HOME_IMAGE = {
  alt: "Strong by Sofie: kommande kurser i Malmö, Mammaträning vår.",
  path: "/og/home/sv-abc123",
} as const satisfies ShareImage;

const HOME = homeHead(ORIGIN, { image: HOME_IMAGE, locale: "sv" });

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
    expect(HOME.links[0]).toEqual({ href: `${ORIGIN}/`, rel: "canonical" });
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

/** A course's head as its page's loader makes it on `today`. */
function headOf(shown: PublicCourse, opts: ShareCardOptions) {
  const course = closedOnceEnded(shown, opts.today);
  return courseHead(ORIGIN, { course, locale: opts.locale, share: courseShare(course, opts) });
}

describe("course page head", () => {
  const course = placeholder("mammatraning-var-2027");
  const head = headOf(course, { locale: "sv", today: "2026-12-26" });

  it("says the same in search results and shared links, under the course's own address", () => {
    const title = "Mammaträning vår i Malmö · Strong by Sofie";
    const address = `${ORIGIN}/book/mammatraning-var-2027`;

    expect(head.links[0]).toEqual({ href: address, rel: "canonical" });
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

  it("is in English for the English page", () => {
    const english = headOf(course, { locale: "en", today: "2026-12-26" });

    expect(english.meta).toContainEqual({
      title: "Postnatal training, spring in Malmö · Strong by Sofie",
    });
    expect(contentOf(english, "description")).toMatch(
      /^Tue & Thu 10:00 · Starts 19 Jan · 6 weeks · from SEK\u00A0960\. Six weeks/,
    );
    expect(contentOf(english, "og:image")).toMatch(/\/og\/course\/mammatraning-var-2027\/en-/);
  });

  it("lets search engines list a course, full or not, until it is over", () => {
    const full = placeholder("mammatraning-host-2026");
    const robotsOf = (shown: PublicCourse, today: string) =>
      contentOf(headOf(shown, { locale: "sv", today }), "robots");

    expect(contentOf(head, "robots")).toBe("max-image-preview:large");
    // Its last class is on 17 December.
    expect(robotsOf(full, "2026-12-17")).toBe("max-image-preview:large");
    expect(robotsOf(full, "2026-12-18")).toBe("noindex, follow");
    expect(robotsOf({ ...course, status: "closed" }, "2026-12-01")).toBe("noindex, follow");
  });
});

describe("a page's languages", () => {
  const course = placeholder("mammatraning-var-2027");
  const pages = {
    course: (locale: Locale) => headOf(course, { locale, today: "2026-12-26" }),
    home: (locale: Locale) => homeHead(ORIGIN, { image: HOME_IMAGE, locale }),
  } as const satisfies Record<string, (locale: Locale) => PageHead>;

  it.each([
    { address: `${ORIGIN}/`, page: pages.home },
    { address: `${ORIGIN}/book/mammatraning-var-2027`, page: pages.course },
  ])("files $address under the language it is in, and names both on both", (each) => {
    const alternates = [
      { href: each.address, hrefLang: "sv", rel: "alternate" },
      { href: `${each.address}?lang=en`, hrefLang: "en", rel: "alternate" },
      { href: each.address, hrefLang: "x-default", rel: "alternate" },
    ];
    const sv = each.page("sv");
    const en = each.page("en");

    expect(sv.links).toEqual([{ href: each.address, rel: "canonical" }, ...alternates]);
    expect(en.links).toEqual([
      { href: `${each.address}?lang=en`, rel: "canonical" },
      ...alternates,
    ]);
    expect(contentOf(sv, "og:url")).toBe(each.address);
    expect(contentOf(en, "og:url")).toBe(`${each.address}?lang=en`);
    expect(contentOf(sv, "og:locale:alternate")).toBe("en_GB");
    expect(contentOf(en, "og:locale:alternate")).toBe("sv_SE");
  });

  it("names no other language of a course that is over, which isn't listed", () => {
    expect(headOf(course, { locale: "en", today: "2027-06-01" }).links).toEqual([
      { href: `${ORIGIN}/book/mammatraning-var-2027?lang=en`, rel: "canonical" },
    ]);
  });

  it("files a course nobody translated under its one address, in both languages", () => {
    const untranslated: PublicCourse = {
      ...course,
      summary: { en: course.summary.sv, sv: course.summary.sv },
      title: { en: course.title.sv, sv: course.title.sv },
    };
    const address = `${ORIGIN}/book/mammatraning-var-2027`;

    for (const locale of ["sv", "en"] as const) {
      const head = headOf(untranslated, { locale, today: "2026-12-26" });
      expect(head.links).toEqual([{ href: address, rel: "canonical" }]);
      expect(contentOf(head, "og:url")).toBe(address);
      expect(contentOf(head, "og:locale:alternate")).toBeNull();
      expect(head.scripts[0]?.children).not.toContain(`${address}?lang=en`);
    }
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
        // The home page in English (`/?lang=en`), or by a tagged link.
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
