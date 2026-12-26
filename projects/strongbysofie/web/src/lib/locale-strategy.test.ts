import { describe, expect, it } from "vitest";

import { registerLocaleStrategy } from "@/lib/locale-strategy";
import { extractLocaleFromRequestAsync } from "@/paraglide/runtime";

registerLocaleStrategy();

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

describe("without a language in the address", () => {
  it("takes the visitor's cookie, ahead of the browser's language", async () => {
    expect(
      await extractLocaleFromRequestAsync(
        request({ "accept-language": "en", cookie: "other=1; PARAGLIDE_LOCALE=sv" }),
      ),
    ).toBe("sv");
  });

  it("takes the browser's language when no cookie names one the site has", async () => {
    for (const [header, locale] of [
      ["en-US,en;q=0.9", "en"],
      ["sv-SE", "sv"],
      ["da,en;q=0.8", "en"],
    ] as const) {
      expect(await extractLocaleFromRequestAsync(request({ "accept-language": header }))).toBe(
        locale,
      );
    }
    expect(
      await extractLocaleFromRequestAsync(
        request({ "accept-language": "en", cookie: "PARAGLIDE_LOCALE=xx" }),
      ),
    ).toBe("en");
  });

  it("is Swedish when the browser wants neither language", async () => {
    expect(await extractLocaleFromRequestAsync(request({ "accept-language": "de" }))).toBe("sv");
    expect(await extractLocaleFromRequestAsync(request({}))).toBe("sv");
  });
});
