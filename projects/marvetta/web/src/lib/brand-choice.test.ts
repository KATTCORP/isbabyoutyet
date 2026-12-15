// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";

import {
  BRAND_COOKIE,
  brandParam,
  chooseBrand,
  documentBrandCookie,
  readBrandCookie,
  resolveBrand,
  serializeBrandCookie,
} from "@/lib/brand-choice";
import type { BrandCookieStore } from "@/lib/brand-choice";
import type { BrandKey } from "@/lib/brands";

/** An in-memory cookie jar, and a spy on what was saved. */
type FakeStore = { store: BrandCookieStore; write: Mock<(brand: BrandKey) => void> };

function fakeStore(saved: string | undefined): FakeStore {
  const write = vi.fn<(brand: BrandKey) => void>();
  const store: BrandCookieStore = { read: () => saved, write };
  return { store, write };
}

function clearBrandCookie(): Disposable {
  const clear = () => {
    document.cookie = `${BRAND_COOKIE}=; Path=/; Max-Age=0`;
  };
  clear();
  return { [Symbol.dispose]: clear };
}

describe("resolveBrand", () => {
  it("prefers a valid ?brand=, then the saved brand, then the default", () => {
    expect(resolveBrand({ enabled: true, param: "bloom", saved: "signal" })).toBe("bloom");
    expect(resolveBrand({ enabled: true, param: "nope", saved: "signal" })).toBe("signal");
    expect(resolveBrand({ enabled: true, param: null, saved: "signal" })).toBe("signal");
    expect(resolveBrand({ enabled: true, param: null, saved: "nope" })).toBe("plum");
    expect(resolveBrand({ enabled: true, param: null, saved: undefined })).toBe("plum");
  });

  it("ignores both in production", () => {
    expect(resolveBrand({ enabled: false, param: "bloom", saved: "signal" })).toBe("plum");
  });
});

describe("the ?brand= parameter", () => {
  it("is read from the search string among other parameters", () => {
    expect(brandParam("?utm_source=x&brand=atelier")).toBe("atelier");
    expect(brandParam("")).toBeNull();
  });
});

describe("the brand cookie", () => {
  it("is found among other cookies", () => {
    expect(readBrandCookie(`PARAGLIDE_LOCALE=sv; ${BRAND_COOKIE}=studio; other=1`)).toBe("studio");
    expect(readBrandCookie("PARAGLIDE_LOCALE=sv")).toBeUndefined();
    expect(readBrandCookie("")).toBeUndefined();
  });

  it("lasts a year across the whole site", () => {
    expect(serializeBrandCookie("ringside")).toBe(
      `${BRAND_COOKIE}=ringside; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  });

  it("round-trips through document.cookie in the browser", () => {
    using _cookie = clearBrandCookie();
    expect(documentBrandCookie.read()).toBeUndefined();

    documentBrandCookie.write("atelier");

    expect(documentBrandCookie.read()).toBe("atelier");
  });
});

describe("chooseBrand", () => {
  it("saves a brand picked with ?brand= so it sticks after a reload", () => {
    const jar = fakeStore("signal");

    expect(chooseBrand("?brand=bloom", { enabled: true, store: jar.store })).toBe("bloom");
    expect(jar.write).toHaveBeenCalledExactlyOnceWith("bloom");
  });

  it("uses the saved brand without saving it again", () => {
    const jar = fakeStore("signal");

    expect(chooseBrand("", { enabled: true, store: jar.store })).toBe("signal");
    expect(chooseBrand("?brand=unknown", { enabled: true, store: jar.store })).toBe("signal");
    expect(jar.write).not.toHaveBeenCalled();
  });

  it("serves the default in production and leaves the cookie alone", () => {
    const jar = fakeStore("signal");

    expect(chooseBrand("?brand=bloom", { enabled: false, store: jar.store })).toBe("plum");
    expect(jar.write).not.toHaveBeenCalled();
  });
});
