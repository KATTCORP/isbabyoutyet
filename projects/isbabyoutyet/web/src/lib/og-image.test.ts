import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { makeResource } from "@isbabyoutyet/backend/convex/test.resource";
import { isString } from "@workspace/runtime/guards";
import { THEME_OPTIONS } from "@/components/baby/utils";
import { getOgBabyArt, withAlpha } from "@/lib/og-baby-art";
import { createHomepageOgImage, createBabyOgImage, textForOgImage } from "@/lib/og-image";

const TEST_FONT_URL = "https://fonts.gstatic.com/s/test.ttf";
const MISSING_PHOTO_URL = "https://cdn.example/missing.jpg";
const THROW_PHOTO_URL = "https://cdn.example/throw.jpg";

function requestUrl(input: RequestInfo | URL) {
  if (isString(input)) {
    return input;
  }
  if ("url" in input) {
    return input.url;
  }
  return input.href;
}

async function stubOgImageFonts() {
  // Local TTF so these tests do not fetch Google Fonts (and do not need a
  // raised Vitest timeout).
  const fontBytes = await readFile(join(import.meta.dirname, "og-image.test.font.ttf"));
  const googleFontUrls: Array<string> = [];
  const originalFetch = globalThis.fetch;
  const fetchStub: typeof fetch = async (input, init) => {
    const url = requestUrl(input);
    if (url.includes("fonts.googleapis.com")) {
      googleFontUrls.push(url);
      return new Response(`@font-face { src: url(${TEST_FONT_URL}); }`);
    }
    if (url === TEST_FONT_URL) {
      return new Response(fontBytes);
    }
    if (url === MISSING_PHOTO_URL) {
      return new Response("missing", { status: 404 });
    }
    if (url === THROW_PHOTO_URL) {
      throw new Error("photo fetch failed");
    }
    return originalFetch(input, init);
  };
  vi.stubGlobal("fetch", fetchStub);
  return makeResource({ googleFontUrls }, () => {
    vi.unstubAllGlobals();
  });
}

test("textForOgImage strips emoji and normalizes whitespace", () => {
  expect(textForOgImage("Baby Name 🌻")).toBe("Baby Name");
  expect(textForOgImage("🌺Mia🌺")).toBe("Mia");
  expect(textForOgImage("Baby 👨‍👩‍👧")).toBe("Baby");
  expect(textForOgImage("Baby 👍🏽")).toBe("Baby");
  expect(textForOgImage("Hello 1️⃣ world")).toBe("Hello 1 world");
  expect(textForOgImage("  spaced   name  ")).toBe("spaced name");
});

test("textForOgImage keeps letters Nunito can draw", () => {
  expect(textForOgImage("José")).toBe("José");
  expect(textForOgImage("Är bäbisen")).toBe("Är bäbisen");
  expect(textForOgImage("Maria")).toBe("Maria");
  expect(textForOgImage("Tiếng Việt")).toBe("Tiếng Việt");
  expect(textForOgImage("Малыш")).toBe("Малыш");
  expect(textForOgImage("Baby €100")).toBe("Baby €100");
  expect(textForOgImage("O’Connor")).toBe("O’Connor");
  expect(textForOgImage("Smith-Jones")).toBe("Smith-Jones");
});

test("textForOgImage strips symbols, controls, and unsupported scripts", () => {
  expect(textForOgImage("Baby ★ ♪ → ∑ ✿")).toBe("Baby");
  expect(textForOgImage("宝宝")).toBe("");
  expect(textForOgImage("طفل")).toBe("");
  expect(textForOgImage("Μωρό")).toBe("");
  expect(textForOgImage("Baby\u0000Name")).toBe("BabyName");
  expect(textForOgImage("Baby\u200BName")).toBe("BabyName");
  expect(textForOgImage("Baby\u00ADName")).toBe("BabyName");
});

test("textForOgImage NFKC-folds compatibility characters", () => {
  expect(textForOgImage("Ｂａｂｙ")).toBe("Baby");
  expect(textForOgImage("①②③")).toBe("123");
  expect(textForOgImage("cafe\u0301")).toBe("café");
});

test("textForOgImage returns empty when only unsupported characters remain", () => {
  expect(textForOgImage("👶")).toBe("");
  expect(textForOgImage("🌻🌺")).toBe("");
  expect(textForOgImage("★★★")).toBe("");
});

test("homepage OG image returns a PNG response", async () => {
  await using _fonts = await stubOgImageFonts();
  const response = await createHomepageOgImage("en-GB");
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  expect(response.headers.get("cache-control")).toBeNull();
  const bytes = new Uint8Array(await response.arrayBuffer());
  // PNG magic number
  expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
});

test("homepage OG image loads glyphs for the localized hero headline", async () => {
  await using fonts = await stubOgImageFonts();
  const response = await createHomepageOgImage("sv");
  expect(response.status).toBe(200);
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(bytes.byteLength).toBeGreaterThan(5000);
  expect(fonts.googleFontUrls.length).toBeGreaterThan(0);
  for (const url of fonts.googleFontUrls) {
    const textParam = new URL(url).searchParams.get("text") ?? "";
    expect(textParam).toContain("Är");
    expect(textParam).toContain("bäbisen");
    expect(textParam).toContain("ute än?");
    expect(textParam).not.toContain("Ella");
  }
});

test("baby OG image includes status-aware card as PNG", async () => {
  await using _fonts = await stubOgImageFonts();
  const response = await createBabyOgImage({
    babyBorn: null,
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "en-GB",
    name: "Alba",
    photoUrl: null,
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  expect(response.headers.get("cache-control")).toBeNull();
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(bytes.byteLength).toBeGreaterThan(5000);
});

test("baby OG image strips emoji from the name before rendering", async () => {
  await using fonts = await stubOgImageFonts();
  const response = await createBabyOgImage({
    babyBorn: null,
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "en-GB",
    name: "River 🌻",
    photoUrl: null,
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(response.status).toBe(200);
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(fonts.googleFontUrls.length).toBeGreaterThan(0);
  for (const url of fonts.googleFontUrls) {
    const textParam = new URL(url).searchParams.get("text") ?? "";
    expect(textParam).toContain("River");
    expect(textParam).not.toContain("🌻");
  }
});

test("baby OG image strips unsupported symbols from the name before rendering", async () => {
  await using fonts = await stubOgImageFonts();
  const response = await createBabyOgImage({
    babyBorn: null,
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "en-GB",
    name: "Sage ★ ♪",
    photoUrl: null,
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(response.status).toBe(200);
  expect(fonts.googleFontUrls.length).toBeGreaterThan(0);
  for (const url of fonts.googleFontUrls) {
    const textParam = new URL(url).searchParams.get("text") ?? "";
    expect(textParam).toContain("Sage");
    expect(textParam).not.toContain("★");
    expect(textParam).not.toContain("♪");
  }
});

test("baby OG image renders message-mode due date copy as PNG", async () => {
  await using _fonts = await stubOgImageFonts();
  const response = await createBabyOgImage({
    babyBorn: null,
    dueDateDisplayMode: "message",
    laborStarted: null,
    locale: "en-GB",
    name: "Nova",
    photoUrl: null,
    publicDueDateText: "Any day now",
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  expect(bytes.byteLength).toBeGreaterThan(5000);
});

test("baby OG image strips emoji from message-mode due date copy", async () => {
  await using fonts = await stubOgImageFonts();
  const response = await createBabyOgImage({
    babyBorn: null,
    dueDateDisplayMode: "message",
    laborStarted: null,
    locale: "en-GB",
    name: "Nova",
    photoUrl: null,
    publicDueDateText: "Due any moment 🎉",
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(response.status).toBe(200);
  expect(fonts.googleFontUrls.length).toBeGreaterThan(0);
  for (const url of fonts.googleFontUrls) {
    const textParam = new URL(url).searchParams.get("text") ?? "";
    expect(textParam).toContain("Due any moment");
    expect(textParam).not.toContain("🎉");
  }
});

test("baby OG image still renders when the photo cannot be fetched", async () => {
  await using _fonts = await stubOgImageFonts();
  const missing = await createBabyOgImage({
    babyBorn: null,
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "en-GB",
    name: "Alba",
    photoUrl: MISSING_PHOTO_URL,
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(missing.status).toBe(200);
  expect(Array.from(new Uint8Array(await missing.arrayBuffer()).slice(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);

  const thrown = await createBabyOgImage({
    babyBorn: null,
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "en-GB",
    name: "Alba",
    photoUrl: THROW_PHOTO_URL,
    theme: "sunny-days",
    timeZone: undefined,
    wentToHospital: null,
  });
  expect(thrown.status).toBe(200);
  expect(Array.from(new Uint8Array(await thrown.arrayBuffer()).slice(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
});

test("withAlpha converts hex to rgba", () => {
  expect(withAlpha("#f49d25", 0.3)).toBe("rgba(244, 157, 37, 0.3)");
});

test("every theme has its own OG art, and unknown themes fall back to the default", () => {
  const arts = THEME_OPTIONS.map((option) => getOgBabyArt(option.value));
  expect(new Set(arts).size).toBe(THEME_OPTIONS.length);
  expect(getOgBabyArt("no-such-theme")).toBe(getOgBabyArt(null));
});

type StatusDates = Pick<
  Parameters<typeof createBabyOgImage>[0],
  "babyBorn" | "laborStarted" | "wentToHospital"
>;

const LABOR: StatusDates = {
  babyBorn: null,
  laborStarted: "2026-08-30T10:00:00Z",
  wentToHospital: null,
};
const HOSPITAL: StatusDates = { ...LABOR, wentToHospital: "2026-08-30T12:00:00Z" };
const BORN: StatusDates = {
  babyBorn: "2026-08-30T18:00:00Z",
  laborStarted: null,
  wentToHospital: null,
};

// A theme draws extra art while labour is on (at home or in hospital, the same
// art, so themes take turns) and once the baby is born. Before that it draws
// less of the same, which the tests above cover.
test.each(
  THEME_OPTIONS.map((option, index) => ({
    statuses: [index % 2 === 0 ? LABOR : HOSPITAL, BORN],
    theme: option.value,
  })),
)("baby OG image renders all the art of theme $theme", async (art) => {
  await using _fonts = await stubOgImageFonts();
  const responses = await Promise.all(
    art.statuses.map((fixture) =>
      createBabyOgImage({
        ...fixture,
        dueDate: "2026-09-01",
        dueDateDisplayMode: "exact",
        locale: "en-GB",
        name: "Alba",
        photoUrl: null,
        theme: art.theme,
        timeZone: "Europe/Stockholm",
      }),
    ),
  );
  for (const response of responses) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  }
});

test("baby OG image loads glyphs for the status card copy and the clamp ellipsis", async () => {
  await using fonts = await stubOgImageFonts();
  await createBabyOgImage({
    babyBorn: "2026-08-30T18:00:00Z",
    dueDate: "2026-09-01",
    dueDateDisplayMode: "exact",
    laborStarted: null,
    locale: "sv",
    name: "Åsa",
    photoUrl: null,
    theme: "mocha-mousse",
    timeZone: "Europe/Stockholm",
    wentToHospital: null,
  });
  expect(fonts.googleFontUrls.length).toBeGreaterThan(0);
  for (const url of fonts.googleFontUrls) {
    const textParam = new URL(url).searchParams.get("text") ?? "";
    expect(textParam).toContain("Är Åsa ute än?");
    expect(textParam).toContain("Ja! Bäbisen är här!");
    expect(textParam).toContain("Välkommen till världen, lilla vän");
    expect(textParam).toContain("Född");
    expect(textParam).toContain("…");
  }
});
