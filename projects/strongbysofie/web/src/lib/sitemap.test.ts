import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { sitemapRoute } from "@/lib/sitemap";

const ORIGIN = "https://example.test";

test("lists the home page and every course that isn't over, full ones too, in both languages", async () => {
  const locations = async (now: string) => {
    const response = await sitemapRoute(async () => PLACEHOLDER_COURSES, {
      now: Date.parse(now),
      origin: ORIGIN,
    });
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    return [...(await response.text()).matchAll(/<loc>(.*)<\/loc>/g)].map((match) => match[1]);
  };

  const both = (path: string) => [`${ORIGIN}${path}`, `${ORIGIN}${path}?lang=en`];

  expect(await locations("2026-12-01T12:00:00Z")).toEqual([
    ...both("/"),
    ...both("/book/mammatraning-var-2027"),
    ...both("/book/tjejtraning-var-2027"),
    ...both("/book/mammatraning-host-2026"),
  ]);
  // The autumn round's last class was on 17 December.
  expect(await locations("2026-12-18T12:00:00Z")).toEqual([
    ...both("/"),
    ...both("/book/mammatraning-var-2027"),
    ...both("/book/tjejtraning-var-2027"),
  ]);
});

test("names every language of a page on each of its addresses", async () => {
  const response = await sitemapRoute(async () => [], { now: 0, origin: ORIGIN });
  const links = `    <xhtml:link rel="alternate" hreflang="sv" href="${ORIGIN}/"/>
    <xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/?lang=en"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}/"/>
`;

  expect(await response.text()).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>${ORIGIN}/</loc>
${links}  </url>
  <url>
    <loc>${ORIGIN}/?lang=en</loc>
${links}  </url>
</urlset>
`);
});

test("lists a course nobody translated once, with no other language", async () => {
  const [course] = PLACEHOLDER_COURSES;
  const untranslated = PLACEHOLDER_COURSES.slice(0, 1).map((each) => ({
    ...each,
    summary: { en: each.summary.sv, sv: each.summary.sv },
    title: { en: each.title.sv, sv: each.title.sv },
  }));
  const response = await sitemapRoute(async () => untranslated, { now: 0, origin: ORIGIN });
  const text = await response.text();

  expect(text).toContain(`  <url>
    <loc>${ORIGIN}/book/${course?.slug}</loc>
  </url>
`);
  expect(text).not.toContain(`${course?.slug}?lang`);
});

test("fails when the courses can't be read, rather than saying there are none", async () => {
  await expect(
    sitemapRoute(async () => await Promise.reject(new Error("Convex is down")), {
      now: 0,
      origin: ORIGIN,
    }),
  ).rejects.toThrow("Convex is down");
});
