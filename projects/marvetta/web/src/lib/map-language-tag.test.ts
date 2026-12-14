import { describe, expect, it } from "vitest";

import { mapAcceptLanguage, mapLanguageTag } from "@/lib/map-language-tag";

describe("mapLanguageTag", () => {
  it("maps every English tag to en-GB and every Swedish tag to sv", () => {
    expect(mapLanguageTag("en")).toBe("en-GB");
    expect(mapLanguageTag("EN-us")).toBe("en-GB");
    expect(mapLanguageTag("en-AU")).toBe("en-GB");
    expect(mapLanguageTag("sv")).toBe("sv");
    expect(mapLanguageTag("sv-FI")).toBe("sv");
  });

  it("returns null for other languages", () => {
    expect(mapLanguageTag("fr")).toBeNull();
    expect(mapLanguageTag("")).toBeNull();
  });
});

describe("mapAcceptLanguage", () => {
  it("honors q-values", () => {
    expect(mapAcceptLanguage("fr;q=0.8,sv;q=0.9")).toBe("sv");
    expect(mapAcceptLanguage("sv,en;q=0.8")).toBe("sv");
    expect(mapAcceptLanguage("de,en-US;q=0.5")).toBe("en-GB");
    expect(mapAcceptLanguage("fr")).toBeNull();
    expect(mapAcceptLanguage(null)).toBeNull();
  });
});
