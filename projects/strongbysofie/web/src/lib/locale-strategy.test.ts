import { describe, expect, it } from "vitest";

import { registerLocaleStrategies } from "@/lib/locale-strategy";
import { extractLocaleFromRequestAsync } from "@/paraglide/runtime";

registerLocaleStrategies();

function request(headers: Record<string, string>) {
  return new Request("https://sofie.test/", { headers });
}

describe("custom-addressLocale server strategy", () => {
  const swedish = {
    "accept-language": "sv",
    cookie: "PARAGLIDE_LOCALE=sv",
  } satisfies Record<string, string>;
  const localeAt = async (address: string) =>
    await extractLocaleFromRequestAsync(
      new Request(`https://sofie.test${address}`, { headers: swedish }),
    );

  it("lets a page's address decide, whatever the cookie says", async () => {
    expect(await localeAt("/?lang=en")).toBe("en");
    expect(await localeAt("/book/mammatraning-var-2027?utm_source=mail&lang=en")).toBe("en");
    expect(await localeAt("/auth/login?redirect=%2Fadmin&lang=en")).toBe("en");
    expect(await localeAt("/admin/courses?lang=en")).toBe("en");
    expect(await localeAt("/booking/abc123?lang=en")).toBe("en");
  });

  it("ignores a language the site doesn't have, and leaves `?lang=` to the addresses that aren't pages", async () => {
    expect(await localeAt("/?lang=de")).toBe("sv");
    expect(await localeAt("/?lang=")).toBe("sv");
    expect(await localeAt("/calendar/mammatraning-var-2027.ics?lang=en")).toBe("sv");
    expect(await localeAt("/og?lang=en")).toBe("sv");
    expect(await localeAt("/api/mcp?lang=en")).toBe("sv");
  });
});

describe("custom-acceptLanguage server strategy", () => {
  it("maps Accept-Language onto an app locale", async () => {
    expect(await extractLocaleFromRequestAsync(request({ "accept-language": "sv" }))).toBe("sv");
    expect(
      await extractLocaleFromRequestAsync(request({ "accept-language": "en-US,en;q=0.8" })),
    ).toBe("en");
    expect(await extractLocaleFromRequestAsync(request({ "accept-language": "en-AU" }))).toBe("en");
  });

  it("lets an explicit cookie choice win over Accept-Language", async () => {
    expect(
      await extractLocaleFromRequestAsync(
        request({ "accept-language": "en", cookie: "other=1; PARAGLIDE_LOCALE=sv" }),
      ),
    ).toBe("sv");
  });

  it("ignores an unknown cookie value and falls back to the header", async () => {
    expect(
      await extractLocaleFromRequestAsync(
        request({ "accept-language": "en", cookie: "PARAGLIDE_LOCALE=xx" }),
      ),
    ).toBe("en");
  });

  it("falls back to the base locale for unsupported languages", async () => {
    expect(await extractLocaleFromRequestAsync(request({ "accept-language": "fr" }))).toBe("sv");
    expect(await extractLocaleFromRequestAsync(request({}))).toBe("sv");
  });
});
