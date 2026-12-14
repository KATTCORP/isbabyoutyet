import { describe, expect, it } from "vitest";

import { mapAcceptLanguage, mapLanguageTag } from "@/lib/map-language-tag";

describe("mapLanguageTag", () => {
  it("maps every English region to en", () => {
    expect(mapLanguageTag("en-US")).toBe("en");
    expect(mapLanguageTag("EN-gb")).toBe("en");
    expect(mapLanguageTag("en")).toBe("en");
    expect(mapLanguageTag("sv-SE")).toBe("sv");
    expect(mapLanguageTag("fr")).toBeNull();
    expect(mapLanguageTag("")).toBeNull();
  });
});

describe("mapAcceptLanguage", () => {
  it("honors q-values", () => {
    expect(mapAcceptLanguage("fr;q=0.8,en-US;q=0.9")).toBe("en");
    expect(mapAcceptLanguage("sv,en;q=0.8")).toBe("sv");
    expect(mapAcceptLanguage("en;q=0.5,sv-SE;q=0.9")).toBe("sv");
    expect(mapAcceptLanguage(null)).toBeNull();
  });
});
