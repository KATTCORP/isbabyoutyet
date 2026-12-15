import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { BRAND_KEYS, DEFAULT_BRAND, brandStyleSheet, brands, isBrandKey } from "@/lib/brands";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { locales } from "@/paraglide/runtime";

const publicDir = fileURLToPath(new URL("../../public", import.meta.url));
const componentsDir = fileURLToPath(new URL("../components", import.meta.url));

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

  it.each(BRAND_KEYS)("%s defines the same motif colours in light and dark", (key) => {
    const brand = brands[key];
    expect(Object.keys(brand.dark.motif).toSorted()).toEqual(
      Object.keys(brand.light.motif).toSorted(),
    );
    for (const name of Object.keys(brand.light.motif)) {
      expect(name).toMatch(new RegExp(`^--${key}-[a-z-]+$`));
    }
  });

  it("gives every candidate its own stylesheet, on disk beside its view, and Plum none", () => {
    expect(brands.plum.stylesheet).toBeNull();
    for (const key of BRAND_KEYS.filter((candidate) => candidate !== DEFAULT_BRAND)) {
      // Vitest resolves `?url` CSS imports to "", so check it is set and the file exists.
      expect(brands[key].stylesheet).not.toBeNull();
      expect(existsSync(`${componentsDir}/brands/${key}/${key}.css`)).toBe(true);
    }
  });

  it.each(locales)("names and explains every brand in %s", (locale) => {
    overwriteGetLocale(() => locale);
    for (const key of BRAND_KEYS) {
      expect(brands[key].name().length).toBeGreaterThan(0);
      expect(brands[key].rationale().length).toBeGreaterThan(20);
    }
  });

  it("recognises brand keys and nothing else", () => {
    expect(isBrandKey("lap")).toBe(true);
    expect(isBrandKey("Lap")).toBe(false);
    expect(isBrandKey("")).toBe(false);
    expect(isBrandKey(null)).toBe(false);
    expect(isBrandKey(undefined)).toBe(false);
  });
});

describe("brandStyleSheet", () => {
  it("scopes the light and dark tokens to the brand's <html data-brand>", () => {
    const [light, dark] = brandStyleSheet(brands.punch).split("\n");

    expect(light).toMatch(/^:root\[data-brand=punch\]\{color-scheme:light;/);
    expect(light).toContain("--background:#2747D6;");
    expect(light).toContain("--punch-card:#FFD54A;");
    expect(light).toContain("--radius:0.875rem;");
    expect(light).toContain(`--brand-font-display:${brands.punch.fonts.display};`);
    expect(dark).toMatch(/^:root\[data-brand=punch\]\.dark\{color-scheme:dark;/);
    expect(dark).toContain("--background:#0E1335;");
    expect(dark).toContain("--punch-card:#F4C94A;");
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
