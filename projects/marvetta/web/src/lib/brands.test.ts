import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { BRAND_KEYS, DEFAULT_BRAND, brandStyleSheet, brands, isBrandKey } from "@/lib/brands";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { locales } from "@/paraglide/runtime";

const publicDir = fileURLToPath(new URL("../../public", import.meta.url));

describe("brand registry", () => {
  it("lists every brand once, with the default first", () => {
    expect(new Set(BRAND_KEYS).size).toBe(BRAND_KEYS.length);
    expect(Object.keys(brands).toSorted()).toEqual([...BRAND_KEYS].toSorted());
    expect(BRAND_KEYS[0]).toBe(DEFAULT_BRAND);
  });

  it.each(BRAND_KEYS)("%s is keyed by its own name and ships its favicon", (key) => {
    const brand = brands[key];
    expect(brand.key).toBe(key);
    expect(existsSync(`${publicDir}${brand.favicon}`)).toBe(true);
    expect(brand.themeColor).toMatch(/^#[0-9A-F]{6}$/);
  });

  it.each(locales)("names and explains every brand in %s", (locale) => {
    overwriteGetLocale(() => locale);
    for (const key of BRAND_KEYS) {
      expect(brands[key].name().length).toBeGreaterThan(0);
      expect(brands[key].rationale().length).toBeGreaterThan(20);
    }
  });

  it("recognises brand keys and nothing else", () => {
    expect(isBrandKey("ringside")).toBe(true);
    expect(isBrandKey("Ringside")).toBe(false);
    expect(isBrandKey("")).toBe(false);
    expect(isBrandKey(null)).toBe(false);
    expect(isBrandKey(undefined)).toBe(false);
  });
});

describe("brandStyleSheet", () => {
  it("scopes the light and dark tokens to the brand's <html data-brand>", () => {
    const [light, dark] = brandStyleSheet(brands.signal).split("\n");

    expect(light).toMatch(/^:root\[data-brand=signal\]\{color-scheme:light;/);
    expect(light).toContain("--background:#F1F0EA;");
    expect(light).toContain("--radius:0rem;");
    expect(light).toContain(`--brand-font-display:${brands.signal.fonts.display};`);
    expect(dark).toMatch(/^:root\[data-brand=signal\]\.dark\{color-scheme:dark;/);
    expect(dark).toContain("--background:#0A0B12;");
  });

  it.each(BRAND_KEYS)("%s defines every shadcn colour in both schemes", (key) => {
    const sheet = brandStyleSheet(brands[key]);
    for (const token of [
      "background",
      "foreground",
      "primary",
      "card",
      "popover",
      "border",
      "ring",
    ]) {
      expect(sheet.match(new RegExp(`--${token}:`, "g"))).toHaveLength(2);
    }
    expect(sheet).not.toContain("</style");
  });
});
