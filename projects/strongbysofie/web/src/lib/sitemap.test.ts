import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import { expect, test } from "vitest";

import { sitemapRoute } from "@/lib/sitemap";

const ORIGIN = "https://example.test";

test("lists the home page and every course that isn't over, full ones too", async () => {
  const locations = async (now: string) => {
    const response = await sitemapRoute(async () => PLACEHOLDER_COURSES, {
      now: Date.parse(now),
      origin: ORIGIN,
    });
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    return [...(await response.text()).matchAll(/<loc>(.*)<\/loc>/g)].map((match) => match[1]);
  };

  expect(await locations("2026-12-01T12:00:00Z")).toEqual([
    `${ORIGIN}/`,
    `${ORIGIN}/book/mammatraning-var-2027`,
    `${ORIGIN}/book/tjejtraning-var-2027`,
    `${ORIGIN}/book/mammatraning-host-2026`,
  ]);
  // The autumn round's last class was on 17 December.
  expect(await locations("2026-12-18T12:00:00Z")).not.toContain(
    `${ORIGIN}/book/mammatraning-host-2026`,
  );
});

test("fails when the courses can't be read, rather than saying there are none", async () => {
  await expect(
    sitemapRoute(async () => await Promise.reject(new Error("Convex is down")), {
      now: 0,
      origin: ORIGIN,
    }),
  ).rejects.toThrow("Convex is down");
});
