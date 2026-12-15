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
    expect(resolveBrand({ enabled: true, param: "today", saved: "punch" })).toBe("today");
    expect(resolveBrand({ enabled: true, param: "nope", saved: "punch" })).toBe("punch");
    expect(resolveBrand({ enabled: true, param: null, saved: "punch" })).toBe("punch");
    expect(resolveBrand({ enabled: true, param: null, saved: "nope" })).toBe("plum");
    expect(resolveBrand({ enabled: true, param: null, saved: undefined })).toBe("plum");
  });

  it("ignores both in production", () => {
    expect(resolveBrand({ enabled: false, param: "today", saved: "punch" })).toBe("plum");
  });
});

describe("the ?brand= parameter", () => {
  it("is read from the search string among other parameters", () => {
    expect(brandParam("?utm_source=x&brand=weave")).toBe("weave");
    expect(brandParam("")).toBeNull();
  });
});

describe("the brand cookie", () => {
  it("is found among other cookies", () => {
    expect(readBrandCookie(`PARAGLIDE_LOCALE=sv; ${BRAND_COOKIE}=chalk; other=1`)).toBe("chalk");
    expect(readBrandCookie("PARAGLIDE_LOCALE=sv")).toBeUndefined();
    expect(readBrandCookie("")).toBeUndefined();
  });

  it("lasts a year across the whole site", () => {
    expect(serializeBrandCookie("lap")).toBe(
      `${BRAND_COOKIE}=lap; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  });

  it("round-trips through document.cookie in the browser", () => {
    using _cookie = clearBrandCookie();
    expect(documentBrandCookie.read()).toBeUndefined();

    documentBrandCookie.write("weave");

    expect(documentBrandCookie.read()).toBe("weave");
  });
});

describe("chooseBrand", () => {
  it("saves a brand picked with ?brand= so it sticks after a reload", () => {
    const jar = fakeStore("punch");

    expect(chooseBrand("?brand=today", { enabled: true, store: jar.store })).toBe("today");
    expect(jar.write).toHaveBeenCalledExactlyOnceWith("today");
  });

  it("uses the saved brand without saving it again", () => {
    const jar = fakeStore("punch");

    expect(chooseBrand("", { enabled: true, store: jar.store })).toBe("punch");
    expect(chooseBrand("?brand=unknown", { enabled: true, store: jar.store })).toBe("punch");
    expect(jar.write).not.toHaveBeenCalled();
  });

  it("serves the default in production and leaves the cookie alone", () => {
    const jar = fakeStore("punch");

    expect(chooseBrand("?brand=today", { enabled: false, store: jar.store })).toBe("plum");
    expect(jar.write).not.toHaveBeenCalled();
  });
});
