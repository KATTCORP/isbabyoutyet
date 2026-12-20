import { hasFormDraftCookie } from "@workspace/ui-patterns/form";
import { expect, test } from "vitest";

import { finishCaching, forOneDay, withSharedCache } from "./cache";
import { draftCookiesReachServer, keepDraftCookiesWhereRead } from "./form-drafts";
import { personalCacheKeyRoutes } from "./personal-cache-key";

const DRAFT = "form-draft%3Aencouragement-message%3Ak1=eyJzYXZlZEF0IjoxfQ";
const COOKIE = `PARAGLIDE_LOCALE=sv; ${DRAFT}`;

function withCookie(path: string) {
  return new Request(`https://example.com${path}`, { headers: { cookie: COOKIE } });
}

/** Every kind of page and resource the site answers. */
const PATHS = [
  "/",
  "/baby/alba-willis",
  "/baby/manifest/abc",
  "/og",
  "/og/preview",
  "/og/baby/abc",
  "/robots.txt",
  "/sitemap.xml",
  "/auth/login",
  "/auth/signup",
  "/auth/forgot-password",
  "/api/auth/get-session",
  "/api/cache/purge",
  "/_serverFn/abc",
  "/dashboard",
  "/dashboard/settings",
  "/dashboard/add",
  "/dashboard/admin/transfers",
  "/dashboards",
];

test("only the dashboard reads draft cookies, and no page the CDN shares does", () => {
  const reading = PATHS.filter(draftCookiesReachServer);
  expect(reading).toEqual([
    "/dashboard",
    "/dashboard/settings",
    "/dashboard/add",
    "/dashboard/admin/transfers",
  ]);
  const sharedPages = new RegExp(personalCacheKeyRoutes()[0]?.src ?? "");
  for (const path of reading) {
    expect(sharedPages.test(path)).toBe(false);
  }
});

test("every other request reaches the app without its draft cookies, and keeps the rest", () => {
  for (const path of PATHS) {
    const forApp = keepDraftCookiesWhereRead(withCookie(path));
    expect(hasFormDraftCookie(forApp.headers.get("cookie"))).toBe(draftCookiesReachServer(path));
    expect(forApp.headers.get("cookie")).toContain("PARAGLIDE_LOCALE=sv");
  }
});

test("a response whose request still carried a draft cookie is never shared, even one marked shared", () => {
  const shared = () => withSharedCache(new Response("ok"), forOneDay("everyone"));
  const leaked = finishCaching(shared(), {
    personal: false,
    request: withCookie("/baby/alba-willis"),
  });
  expect(leaked.headers.get("cache-control")).toBe("private, no-store");
  expect(leaked.headers.get("vercel-cdn-cache-control")).toBe("private, no-store");

  // Stripped first, as `server.ts` does, the same page stays shared.
  const kept = finishCaching(shared(), {
    personal: false,
    request: keepDraftCookiesWhereRead(withCookie("/baby/alba-willis")),
  });
  expect(kept.headers.get("vercel-cdn-cache-control")).toContain("s-maxage");
});
