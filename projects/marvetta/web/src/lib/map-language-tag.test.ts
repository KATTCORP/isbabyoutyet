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

  it("ignores malformed q-values and other parameters, and empty tags", () => {
    expect(mapAcceptLanguage("sv;q=high,en;q=0.5")).toBe("sv");
    expect(mapAcceptLanguage("en;level=1;q,sv;q=0.1")).toBe("en-GB");
    expect(mapAcceptLanguage(";q=1, ,sv")).toBe("sv");
  });
});
