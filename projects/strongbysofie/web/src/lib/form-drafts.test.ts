import { hasFormDraftCookie } from "@workspace/ui-patterns/form";
import { expect, test } from "vitest";

import { finishCaching, sharedCacheFor } from "@/lib/cdn-cache";
import { draftCookiesReachServer, keepDraftCookiesWhereRead } from "@/lib/form-drafts";

const DRAFT = "form-draft%3Abooking%3Ak1=eyJzYXZlZEF0IjoxfQ";
const COOKIE = `PARAGLIDE_LOCALE=sv; ${DRAFT}`;

function withCookie(path: string) {
  return new Request(`https://sofie.test${path}`, { headers: { cookie: COOKIE } });
}

/** Every kind of page and resource the site answers. */
const PATHS = [
  "/",
  "/book/mammatraning-var-2027",
  "/booking/tok_123",
  "/calendar/mammatraning-var-2027.ics",
  "/calendar/mammatraning-var-2027/google/sv",
  "/calendar/admin/abc.ics",
  "/og/home/v1",
  "/og/course/mammatraning-var-2027/v1",
  "/robots.txt",
  "/sitemap.xml",
  "/api/auth/get-session",
  "/api/mcp",
  "/_serverFn/abc",
  "/admin",
  "/admin/courses/new",
  "/admin/bookings",
  "/auth/login",
  "/auth/signup",
  "/authors",
  "/administrator",
];

test("only the admin and sign-in pages read draft cookies, and the CDN shares none of them", () => {
  const reading = PATHS.filter(draftCookiesReachServer);
  expect(reading).toEqual([
    "/admin",
    "/admin/courses/new",
    "/admin/bookings",
    "/auth/login",
    "/auth/signup",
  ]);
  for (const path of reading) {
    expect(sharedCacheFor(path)).toBeNull();
  }
});

test("every other request reaches the app without its draft cookies, and keeps the rest", () => {
  for (const path of PATHS) {
    const forApp = keepDraftCookiesWhereRead(withCookie(path));
    expect(hasFormDraftCookie(forApp.headers.get("cookie"))).toBe(draftCookiesReachServer(path));
    expect(forApp.headers.get("cookie")).toContain("PARAGLIDE_LOCALE=sv");
  }
});

test("a response whose request still carried a draft cookie is never shared, even on a course page", () => {
  const response = finishCaching(new Response("<!doctype html>", { status: 200 }), {
    keyedLocale: "sv",
    locale: "sv",
    request: withCookie("/book/mammatraning-var-2027"),
  });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.has("vercel-cdn-cache-control")).toBe(false);

  // Stripped first, as `server.ts` does, the same page stays shared.
  const shared = finishCaching(new Response("<!doctype html>", { status: 200 }), {
    keyedLocale: "sv",
    locale: "sv",
    request: keepDraftCookiesWhereRead(withCookie("/book/mammatraning-var-2027")),
  });
  expect(shared.headers.get("vercel-cdn-cache-control")).toContain("s-maxage");
});
