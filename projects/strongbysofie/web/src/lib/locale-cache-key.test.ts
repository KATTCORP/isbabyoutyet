import { describe, expect, it } from "vitest";

import {
  LOCALE_KEYED_PATHS,
  localeCacheKeyRoutes,
  takeLocaleCacheKey,
} from "@/lib/locale-cache-key";
import type { LocaleCookieMatch, SessionCookieMatch } from "@/lib/locale-cache-key";

describe("localeCacheKeyRoutes", () => {
  it("keys each shared path on a signed-in cookie, each exact locale cookie, then any other value", () => {
    const sv: LocaleCookieMatch = { key: "LOCALE", type: "cookie", value: "^sv$" };
    const en: LocaleCookieMatch = { key: "LOCALE", type: "cookie", value: "^en$" };
    const session: SessionCookieMatch = {
      key: "cookie",
      type: "header",
      value: String.raw`.*better-auth\..*`,
    };

    expect(localeCacheKeyRoutes({ cookieName: "LOCALE", locales: ["sv", "en"] })).toEqual([
      { check: true, dest: "$1?__locale=_", has: [session], src: LOCALE_KEYED_PATHS },
      {
        check: true,
        dest: "$1?__locale=sv",
        has: [sv],
        missing: [session],
        src: LOCALE_KEYED_PATHS,
      },
      {
        check: true,
        dest: "$1?__locale=en",
        has: [en],
        missing: [session],
        src: LOCALE_KEYED_PATHS,
      },
      {
        check: true,
        dest: "$1?__locale=_",
        has: [{ key: "LOCALE", type: "cookie" }],
        missing: [session, sv, en],
        src: LOCALE_KEYED_PATHS,
      },
    ]);
  });

  it("matches the course pages, keeping the path for the rewrite, and nothing else", () => {
    const paths = new RegExp(LOCALE_KEYED_PATHS);

    for (const path of [
      "/",
      "/book/mammatraning-var-2027",
      "/calendar/mammatraning-var-2027.ics",
      "/calendar/mammatraning-var-2027/google/tue",
    ]) {
      expect(paths.exec(path)?.[1]).toBe(path);
    }
    for (const path of [
      "/admin",
      "/booking/abc",
      "/book/a/b",
      "/calendar/x",
      "/assets/a.js",
      "/robots.txt",
    ]) {
      expect(paths.test(path)).toBe(false);
    }
  });

  it("escapes regex syntax in locale tags", () => {
    const [, route] = localeCacheKeyRoutes({ cookieName: "LOCALE", locales: ["x.y"] });

    expect(route?.has).toEqual([{ key: "LOCALE", type: "cookie", value: String.raw`^x\.y$` }]);
  });
});

describe("takeLocaleCacheKey", () => {
  it("passes a request without the key param through untouched", () => {
    const request = new Request("https://sofie.test/?q=lax");
    const cacheKey = takeLocaleCacheKey(request);

    expect(cacheKey.locale).toBeNull();
    expect(cacheKey.request).toBe(request);
  });

  it("strips the key param and keeps the rest of the request", () => {
    const request = new Request("https://sofie.test/?q=lax&__locale=en&unit=c", {
      headers: { cookie: "PARAGLIDE_LOCALE=en" },
    });
    const cacheKey = takeLocaleCacheKey(request);

    expect(cacheKey.locale).toBe("en");
    expect(cacheKey.request.url).toBe("https://sofie.test/?q=lax&unit=c");
    expect(cacheKey.request.headers.get("cookie")).toBe("PARAGLIDE_LOCALE=en");
  });
});
