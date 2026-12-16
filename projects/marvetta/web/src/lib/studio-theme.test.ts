import { ACCENT_KEYS, THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import { expect, test } from "vitest";

import { contrastRatio, cssOklch, mixOklab } from "@/lib/color";
import type { Oklch } from "@/lib/color";
import {
  MOTIF_KEYS,
  resolvePalette,
  studioThemeAttributes,
  THEMES,
  themeStyle,
  themeTokens,
  themeTokensSchema,
} from "@/lib/studio-theme";
import type { ResolvedPalette, ThemeTokens } from "@/lib/studio-theme";

/** Text and the grounds it sits on, by palette role. */
const TEXT_PAIRS = [
  ["ink", "bg"],
  ["ink", "surface"],
  ["ink", "sunken"],
  ["ink", "accentSoft"],
  ["muted", "bg"],
  ["muted", "surface"],
  ["accentInk", "bg"],
  ["accentInk", "surface"],
  ["accentInk", "accentSoft"],
  ["onAccent", "accent"],
  ["heroInk", "heroBg"],
  ["heroMuted", "heroBg"],
  ["headerInk", "headerBg"],
] as const satisfies ReadonlyArray<readonly [keyof ResolvedPalette, keyof ResolvedPalette]>;

test("every theme is a valid token object, with its own motif", () => {
  for (const key of THEME_KEYS) {
    expect(themeTokensSchema.parse(THEMES[key])).toEqual(THEMES[key]);
  }
  expect(new Set(THEME_KEYS.map((key) => THEMES[key].motif)).size).toBe(MOTIF_KEYS.length);
});

test("text passes WCAG AA (4.5:1) in every theme with every accent", () => {
  const failures: Array<string> = [];
  for (const theme of THEME_KEYS) {
    for (const accent of ACCENT_KEYS) {
      const colors = resolvePalette({ accent, tokens: themeTokens(theme) });
      for (const [text, ground] of TEXT_PAIRS) {
        const ratio = contrastRatio([colors[text], colors[ground]]);
        if (ratio < 4.5) {
          failures.push(`${theme}/${accent}: ${text} on ${ground} is ${ratio.toFixed(2)}`);
        }
      }
    }
  }
  expect(failures).toEqual([]);
});

test("the schema takes keys from the allowlists only, never raw CSS", () => {
  const base: ThemeTokens = THEMES.sunrise;
  const tries = [
    { ...base, palette: { ...base.palette, bg: "#ff0000" } },
    { ...base, palette: { ...base.palette, ink: "red; background: url(x)" } },
    { ...base, fonts: { ...base.fonts, display: "Comic Sans MS" } },
    { ...base, motif: "custom" },
    { ...base, css: "body { display: none }" },
  ];
  for (const attempt of tries) {
    expect(themeTokensSchema.safeParse(attempt).success).toBe(false);
  }
});

test("the accent fills the accent roles; a dark theme lights an ink accent up", () => {
  const sunrise = resolvePalette({ accent: "ink", tokens: THEMES.sunrise });
  const stage = resolvePalette({ accent: "ink", tokens: THEMES.stage });
  expect(sunrise.accent[0]).toBeLessThan(0.5);
  expect(stage.accent[0]).toBeGreaterThan(0.8);
  expect(stage.accentInk[0]).toBeGreaterThan(0.8);
  const hero = resolvePalette({
    accent: "ocean",
    tokens: {
      ...THEMES.sunrise,
      palette: { ...THEMES.sunrise.palette, heroBg: "accent", heroInk: "on-accent" },
    },
  });
  expect(hero.heroBg).toEqual(hero.accent);
  expect(hero.heroInk).toEqual(hero.onAccent);
});

test("the generated variables carry the tokens as CSS", () => {
  const style = themeStyle({ accent: "coral", tokens: THEMES.fightnight });
  expect(style["--site-font-display"]).toContain("Anton");
  expect(style["--site-display-case"]).toBe("uppercase");
  expect(style["--site-radius"]).toBe("0");
  expect(style["--site-button-radius"]).toBe("0");
  expect(style["--site-border"]).toBe("3px");
  expect(style["--site-shadow"]).toBe("5px 5px 0 var(--site-ink)");
  expect(style["--site-accent"]).toMatch(/^oklch\(/);

  const sunrise = themeStyle({ accent: "rose", tokens: THEMES.sunrise });
  expect(sunrise["--site-card-border"]).toBe("transparent");
  expect(sunrise["--site-button-radius"]).toBe("999px");
  expect(sunrise["--site-display-variation"]).toContain("SOFT");
  expect(themeStyle({ accent: "rose", tokens: THEMES.pool })["--site-button-radius"]).toBe(
    "0.5rem",
  );

  // A remixed token object: italic display, plain-case labels.
  const remix: ThemeTokens = {
    ...THEMES.riso,
    display: { ...THEMES.riso.display, case: "none", italic: true },
    label: { case: "none", tracking: "wider" },
  };
  expect(themeTokensSchema.parse(remix)).toEqual(remix);
  const remixed = themeStyle({ accent: "teal", tokens: remix });
  expect(remixed["--site-display-style"]).toBe("italic");
  expect(remixed["--site-display-case"]).toBe("none");
  expect(remixed["--site-label-case"]).toBe("none");
  expect(remixed["--site-label-tracking"]).toBe("0.2em");
});

test("a themed element carries the keys, the motif, the pattern and the variables", () => {
  const attributes = studioThemeAttributes({ accent: "teal", theme: "chalkboard" });
  expect(attributes).toMatchObject({
    "data-accent": "teal",
    "data-motif": "chalk",
    "data-pattern": "dust",
    "data-scheme": "dark",
    "data-studio-theme": "chalkboard",
  });
  expect(attributes.style["--site-bg"]).toBe(cssOklch([0.255, 0.022, 168]));
});

test("colour maths: mixing, CSS and contrast", () => {
  const black: Oklch = [0, 0, 0];
  const white: Oklch = [1, 0, 0];
  expect(contrastRatio([black, white])).toBeCloseTo(21, 0);
  expect(contrastRatio([white, white])).toBe(1);
  expect(mixOklab({ amount: 0.5, from: black, to: white })[0]).toBeCloseTo(0.5);
  expect(mixOklab({ amount: 0, from: [0.6, 0.1, 40], to: white })).toEqual([0.6, 0.1, 40]);
  expect(cssOklch([0.123456, 0.1, 42.123])).toBe("oklch(0.1235 0.1 42.12)");
});
