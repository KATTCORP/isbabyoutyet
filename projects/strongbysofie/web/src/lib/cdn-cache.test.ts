import { describe, expect, it } from "vitest";

import { finishCaching, sharedCacheFor } from "@/lib/cdn-cache";
import type { CdnCacheOptions } from "@/lib/cdn-cache";
import { takeLocaleCacheKey } from "@/lib/locale-cache-key";
import { registerLocaleStrategy } from "@/lib/locale-strategy";
import { baseLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";
import { paraglideMiddleware } from "@/paraglide/server";

registerLocaleStrategy();

function html(init: ResponseInit = {}) {
  return new Response("<!doctype html>", {
    headers: { "content-type": "text/html; charset=utf-8", vary: "Cookie" },
    ...init,
  });
}

function request(path: string, init: RequestInit = {}) {
  return new Request(`https://sofie.test${path}`, init);
}

type CacheHeaders = {
  cacheControl: string | null;
  cdnCacheControl: string | null;
  tags: string | null;
  vary: string | null;
};

function cacheHeaders(response: Response): CacheHeaders {
  return {
    cacheControl: response.headers.get("cache-control"),
    cdnCacheControl: response.headers.get("vercel-cdn-cache-control"),
    tags: response.headers.get("vercel-cache-tag"),
    vary: response.headers.get("vary"),
  };
}

const COURSE_PAGE = "public, s-maxage=300, stale-while-revalidate=600";

const privateHeaders = {
  cacheControl: "private, no-store",
  cdnCacheControl: null,
  tags: null,
  vary: "Cookie",
} as const satisfies CacheHeaders;

const sv = { "accept-language": "sv" } as const satisfies Record<string, string>;
const anonymousSv = { keyedLocale: null, locale: "sv" } as const satisfies Omit<
  CdnCacheOptions,
  "request"
>;

describe("sharedCacheFor", () => {
  it("shares the course pages per language, robots and sitemap with everyone, nothing else", () => {
    for (const path of ["/", "/book/mammatraning-var-2027"]) {
      expect(sharedCacheFor(path)).toMatchObject({
        sameFor: "language",
        staleSeconds: 600,
        tags: ["courses"],
      });
    }
    // Nothing corrects a calendar file or link after it loads: like the
    // pages, a copy a purge missed is served stale for ten minutes at most.
    for (const path of [
      "/calendar/mammatraning-var-2027.ics",
      "/calendar/mammatraning-var-2027/google/tue",
    ]) {
      expect(sharedCacheFor(path)).toMatchObject({
        maxAgeSeconds: 300,
        sameFor: "language",
        staleSeconds: 600,
        tags: ["courses"],
      });
    }
    // A share image's address is a checksum of it, language included: one
    // copy is everyone's, for good.
    for (const path of ["/og/home/sv-abc123", "/og/course/mammatraning-var-2027/en-abc123"]) {
      expect(sharedCacheFor(path)).toMatchObject({
        immutable: true,
        maxAgeSeconds: 31_536_000,
        sameFor: "everyone",
        tags: [],
      });
    }
    // The sitemap lists the courses: as fresh as their pages, one copy for everyone.
    expect(sharedCacheFor("/sitemap.xml")).toEqual({
      immutable: false,
      maxAgeSeconds: 300,
      sameFor: "everyone",
      staleSeconds: 600,
      tags: ["courses"],
    });
    expect(sharedCacheFor("/robots.txt")).toMatchObject({ sameFor: "everyone", tags: [] });
    for (const path of [
      "/admin",
      "/admin/courses",
      "/auth/login",
      "/booking/abc123",
      "/api/mcp",
      "/api/cache/purge",
      "/_serverFn/abc",
      "/book",
      "/book/a/b",
      "/calendar/x",
      "/calendar/admin/abc123.ics",
      // Made-up courses, drawn afresh each time.
      "/og/preview",
      // The fixed addresses only redirect to the current checksum.
      "/og",
      "/og/home",
      "/og/course/mammatraning-var-2027",
      "/og/course/a/b/c",
    ]) {
      expect(sharedCacheFor(path)).toBeNull();
    }
  });
});

describe("finishCaching", () => {
  it("shares a cookieless course page per Accept-Language, tagged, without varying on Cookie", async () => {
    const response = finishCaching(html(), {
      keyedLocale: null,
      locale: "en",
      request: request("/", { headers: { "accept-language": "en-US,en;q=0.9" } }),
    });

    expect(cacheHeaders(response)).toEqual({
      cacheControl: "public, max-age=0, must-revalidate",
      cdnCacheControl: COURSE_PAGE,
      tags: "courses",
      vary: "Accept-Language",
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<!doctype html>");
  });

  it("shares the base locale for a missing or unsupported Accept-Language", () => {
    const missing = finishCaching(html(), { ...anonymousSv, request: request("/book/x") });
    const unsupported = finishCaching(html(), {
      ...anonymousSv,
      request: request("/book/x", { headers: { "accept-language": "fr" } }),
    });

    expect(cacheHeaders(missing).cdnCacheControl).toBe(COURSE_PAGE);
    expect(cacheHeaders(unsupported).cdnCacheControl).toBe(COURSE_PAGE);
  });

  it("keeps private a page a cookie rendered in another locale than Accept-Language", () => {
    const response = finishCaching(html(), {
      ...anonymousSv,
      request: request("/", {
        headers: { "accept-language": "en", cookie: "PARAGLIDE_LOCALE=sv" },
      }),
    });

    expect(cacheHeaders(response)).toEqual(privateHeaders);
  });

  it("shares a page keyed by its locale cookie without varying on Accept-Language", () => {
    const response = finishCaching(html(), {
      keyedLocale: "sv",
      locale: "sv",
      request: request("/book/x", {
        headers: { "accept-language": "en", cookie: "PARAGLIDE_LOCALE=sv" },
      }),
    });

    expect(cacheHeaders(response)).toEqual({
      cacheControl: "public, max-age=0, must-revalidate",
      cdnCacheControl: COURSE_PAGE,
      tags: "courses",
      vary: null,
    });
  });

  it("keeps private a render under a locale key it wasn't rendered in", () => {
    const forged = finishCaching(html(), {
      keyedLocale: "en",
      locale: "sv",
      request: request("/", { headers: sv }),
    });
    const unknownCookie = finishCaching(html(), {
      keyedLocale: "_",
      locale: "sv",
      request: request("/", { headers: { cookie: "PARAGLIDE_LOCALE=xx" } }),
    });

    expect(cacheHeaders(forged)).toEqual(privateHeaders);
    expect(cacheHeaders(unknownCookie)).toEqual(privateHeaders);
  });

  it("keeps the other Vary entries", () => {
    const response = finishCaching(
      html({ headers: { "content-type": "text/html", vary: "Accept-Encoding, Cookie" } }),
      { ...anonymousSv, request: request("/", { headers: sv }) },
    );

    expect(cacheHeaders(response).vary).toBe("Accept-Encoding, Accept-Language");
  });

  it("shares a course's redirect on the CDN, never in a browser", () => {
    const moved = new Response(null, {
      headers: { location: "/book/mammatraning-var-2027" },
      status: 308,
    });
    const response = finishCaching(moved, {
      ...anonymousSv,
      request: request("/book/mammatraning-2027", { headers: sv }),
    });

    expect(cacheHeaders(response)).toEqual({
      cacheControl: "no-store",
      cdnCacheControl: COURSE_PAGE,
      tags: "courses",
      vary: "Accept-Language",
    });
    expect(response.headers.get("location")).toBe("/book/mammatraning-var-2027");
  });

  it("keeps a share image for good, in browsers too, and never its redirect", () => {
    const image = new Response("png", { headers: { "content-type": "image/png", vary: "Cookie" } });
    const moved = new Response(null, { headers: { location: "/og/home/sv-new" }, status: 307 });

    expect(
      cacheHeaders(
        finishCaching(image, {
          ...anonymousSv,
          request: request("/og/home/sv-new", { headers: sv }),
        }),
      ),
    ).toEqual({
      cacheControl: "public, max-age=31536000, immutable",
      cdnCacheControl: "public, s-maxage=31536000, stale-while-revalidate=0",
      tags: null,
      vary: null,
    });
    expect(
      cacheHeaders(
        finishCaching(moved, {
          ...anonymousSv,
          request: request("/og/home/sv-old", { headers: sv }),
        }),
      ).cacheControl,
    ).toBe("private, no-store");
  });

  it("serves a stale Google Calendar link for ten minutes at most", () => {
    const google = new Response(null, {
      headers: { location: "https://calendar.google.com/calendar/render?action=TEMPLATE" },
      status: 302,
    });
    const response = finishCaching(google, {
      ...anonymousSv,
      request: request("/calendar/mammatraning-var-2027/google/tue", { headers: sv }),
    });

    expect(cacheHeaders(response)).toEqual({
      cacheControl: "no-store",
      cdnCacheControl: "public, s-maxage=300, stale-while-revalidate=600",
      tags: "courses",
      vary: "Accept-Language",
    });
  });

  it("only shares successful reads", () => {
    const options: CdnCacheOptions = { ...anonymousSv, request: request("/", { headers: sv }) };

    expect(
      cacheHeaders(
        finishCaching(html(), {
          ...anonymousSv,
          request: request("/", { headers: sv, method: "HEAD" }),
        }),
      ).cdnCacheControl,
    ).toBe(COURSE_PAGE);
    expect(
      cacheHeaders(
        finishCaching(html(), {
          ...anonymousSv,
          request: request("/", { headers: sv, method: "POST" }),
        }),
      ),
    ).toEqual(privateHeaders);
    expect(cacheHeaders(finishCaching(html({ status: 404 }), options))).toEqual(privateHeaders);
    expect(cacheHeaders(finishCaching(html({ status: 500 }), options))).toEqual(privateHeaders);
    expect(
      cacheHeaders(
        finishCaching(
          html({ headers: { "content-type": "text/html", "set-cookie": "a=b", vary: "Cookie" } }),
          options,
        ),
      ),
    ).toEqual(privateHeaders);
  });

  it("shares an address that names its language by itself, whatever the visitor's", () => {
    const english = { keyedLocale: null, locale: "en" } as const satisfies Omit<
      CdnCacheOptions,
      "request"
    >;
    const anonymous = finishCaching(html(), {
      ...english,
      request: request("/?lang=en", { headers: sv }),
    });
    // The CDN keys a visitor with a locale cookie under it as well.
    const withCookie = finishCaching(html(), {
      ...english,
      keyedLocale: "sv",
      request: request("/book/x?lang=en", {
        headers: { ...sv, cookie: "PARAGLIDE_LOCALE=sv" },
      }),
    });

    for (const response of [anonymous, withCookie]) {
      expect(cacheHeaders(response)).toEqual({
        cacheControl: "public, max-age=0, must-revalidate",
        cdnCacheControl: COURSE_PAGE,
        tags: "courses",
        vary: null,
      });
    }
  });

  it("never shares such an address in another language, or a signed-in visitor's", () => {
    const wrongLanguage = finishCaching(html(), {
      ...anonymousSv,
      request: request("/?lang=en", { headers: sv }),
    });
    const signedIn = finishCaching(html(), {
      keyedLocale: "_",
      locale: "en",
      request: request("/?lang=en", {
        headers: { ...sv, cookie: "__Secure-better-auth.session_token=abc" },
      }),
    });
    // The key signed-in visitors read under, reached with a broken locale
    // cookie: a copy there would be served to them.
    const signedInKey = finishCaching(html(), {
      keyedLocale: "_",
      locale: "en",
      request: request("/?lang=en", { headers: { ...sv, cookie: "PARAGLIDE_LOCALE=xx" } }),
    });

    expect(cacheHeaders(wrongLanguage)).toEqual(privateHeaders);
    expect(cacheHeaders(signedIn)).toEqual(privateHeaders);
    expect(cacheHeaders(signedInKey)).toEqual(privateHeaders);
  });

  it("treats a language the site doesn't have as none", () => {
    const shared = finishCaching(html(), {
      ...anonymousSv,
      request: request("/?lang=de", { headers: sv }),
    });
    const cookieRendered = finishCaching(html(), {
      ...anonymousSv,
      request: request("/?lang=de", {
        headers: { "accept-language": "en", cookie: "PARAGLIDE_LOCALE=sv" },
      }),
    });

    expect(cacheHeaders(shared).vary).toBe("Accept-Language");
    expect(cacheHeaders(cookieRendered)).toEqual(privateHeaders);
  });

  it("leaves the calendar's own ?lang= to the calendar", () => {
    const file = finishCaching(html(), {
      ...anonymousSv,
      request: request("/calendar/x.ics?lang=en", { headers: sv }),
    });

    expect(cacheHeaders(file)).toMatchObject({
      cdnCacheControl: COURSE_PAGE,
      vary: "Accept-Language",
    });
  });

  it("never shares a signed-in render or a page that asks to stay private", () => {
    const signedIn = finishCaching(html(), {
      ...anonymousSv,
      request: request("/", {
        headers: { ...sv, cookie: "__Secure-better-auth.session_token=abc" },
      }),
    });
    const privatePage = finishCaching(
      html({ headers: { "cache-control": "private, no-store", vary: "Cookie" } }),
      { ...anonymousSv, request: request("/", { headers: sv }) },
    );

    expect(cacheHeaders(signedIn)).toEqual(privateHeaders);
    expect(cacheHeaders(privatePage)).toEqual(privateHeaders);
  });

  it("makes every other path private, whatever its route set", () => {
    for (const path of ["/admin", "/booking/abc123", "/api/mcp", "/auth/login"]) {
      const response = finishCaching(
        html({
          headers: {
            "cache-control": "public, max-age=600",
            vary: "Cookie",
            "vercel-cache-tag": "courses",
            "vercel-cdn-cache-control": "max-age=60",
          },
        }),
        { ...anonymousSv, request: request(path, { headers: sv }) },
      );
      expect(cacheHeaders(response)).toEqual(privateHeaders);
    }
  });

  it("keeps private pages private in the language their address names", () => {
    for (const path of ["/admin", "/booking/abc123", "/auth/login"]) {
      for (const keyedLocale of [null, "en"]) {
        const response = finishCaching(html(), {
          keyedLocale,
          locale: "en",
          request: request(`${path}?lang=en`, { headers: sv }),
        });
        expect(cacheHeaders(response)).toEqual(privateHeaders);
      }
    }
  });

  it("keeps a route's own private max-age (the admin calendar), but never on the CDN", () => {
    const feed = finishCaching(
      new Response("BEGIN:VCALENDAR", {
        headers: { "cache-control": "private, max-age=300", vary: "Cookie" },
      }),
      { ...anonymousSv, request: request("/calendar/admin/abc123.ics", { headers: sv }) },
    );
    expect(cacheHeaders(feed)).toEqual({ ...privateHeaders, cacheControl: "private, max-age=300" });

    const elsewhere = finishCaching(
      html({ headers: { "cache-control": "private, max-age=300", vary: "Cookie" } }),
      { ...anonymousSv, request: request("/booking/abc123", { headers: sv }) },
    );
    expect(cacheHeaders(elsewhere)).toEqual(privateHeaders);

    const noStore = finishCaching(
      html({ headers: { "cache-control": "private, max-age=60, no-store", vary: "Cookie" } }),
      { ...anonymousSv, request: request("/calendar/admin/abc123.ics", { headers: sv }) },
    );
    expect(cacheHeaders(noStore)).toEqual(privateHeaders);
  });

  it("shares robots.txt and the sitemap with everyone until the next deploy", () => {
    const text = new Response("User-agent: *", {
      headers: { "content-type": "text/plain", vary: "Cookie" },
    });
    const response = finishCaching(text, {
      keyedLocale: null,
      locale: "en",
      request: request("/robots.txt", {
        headers: { "accept-language": "sv", cookie: "PARAGLIDE_LOCALE=en" },
      }),
    });

    expect(cacheHeaders(response)).toEqual({
      cacheControl: "public, max-age=0, must-revalidate",
      cdnCacheControl: "public, s-maxage=86400, stale-while-revalidate=31536000",
      tags: null,
      vary: null,
    });
  });
});

type Served = {
  rendered: Locale;
  /** Whether the CDN may keep it. */
  shared: boolean;
  vary: string | null;
};

describe("finishCaching after Paraglide's middleware", () => {
  /** Renders and finishes a request as `server.ts` does. */
  async function serve(incoming: Request): Promise<Served> {
    const cacheKey = takeLocaleCacheKey(incoming);
    let rendered: Locale = baseLocale;
    const response = await paraglideMiddleware(cacheKey.request, (context) => {
      rendered = context.locale;
      return new Response("page");
    });
    // What the CDN must not see on every response.
    expect(response.headers.get("vary")).toBe("Cookie, Accept-Language");
    const finished = finishCaching(response, {
      keyedLocale: cacheKey.locale,
      locale: rendered,
      request: cacheKey.request,
    });
    const headers = cacheHeaders(finished);
    return { rendered, shared: headers.cdnCacheControl !== null, vary: headers.vary };
  }

  it("varies on Accept-Language only where that header picks the copy", async () => {
    const english = { "accept-language": "en" } as const satisfies Record<string, string>;

    expect(await serve(request("/", { headers: english }))).toEqual({
      rendered: "en",
      shared: true,
      vary: "Accept-Language",
    });
    expect(await serve(request("/?lang=en", { headers: sv }))).toEqual({
      rendered: "en",
      shared: true,
      vary: null,
    });
    expect(
      await serve(
        request("/?__locale=sv", { headers: { ...english, cookie: "PARAGLIDE_LOCALE=sv" } }),
      ),
    ).toEqual({ rendered: "sv", shared: true, vary: null });
    for (const path of ["/sitemap.xml", "/robots.txt", "/og/home/sv-abc123"]) {
      expect(await serve(request(path, { headers: english }))).toMatchObject({
        shared: true,
        vary: null,
      });
    }
  });

  it("shares what a header with a refused language renders", async () => {
    expect(await serve(request("/", { headers: { "accept-language": "en;q=0,de" } }))).toEqual({
      rendered: "sv",
      shared: true,
      vary: "Accept-Language",
    });
  });
});
