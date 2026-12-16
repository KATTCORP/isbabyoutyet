/**
 * Studio themes as data. A theme is a token object: palette roles that pick
 * from a swatch allowlist, fonts from a font allowlist, and a handful of
 * closed choices (type, corners, edges, shadow, motif, pattern). The page's
 * CSS custom properties are generated from it (`studioThemeStyle`), and the
 * motif and pattern keys pick the hand-made parts in `studio-site.css`.
 *
 * Nothing here takes a raw colour, a font name or CSS: every value is a key
 * from a closed list, so a token object can be checked with
 * `themeTokensSchema` before it touches a page. The backend stores only the
 * theme and accent keys (`studioOptions.ts`); a later "remix" can store a
 * validated token object the same way.
 */
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import type { CSSProperties } from "react";
import { z } from "zod";

import { cssOklch, mixOklab } from "@/lib/color";
import type { Oklch } from "@/lib/color";

/* ------------------------------------------------------------- allowlists */

/** Grounds, inks and lines a theme may paint with (the swatches' names). */
const SWATCH_KEYS = [
  "botanical-cream",
  "botanical-green",
  "botanical-kraft",
  "botanical-line",
  "botanical-moss",
  "botanical-sheet",
  "chalk",
  "chalk-dim",
  "chalk-line",
  "frame-wood",
  "poster-card",
  "poster-dust",
  "poster-grey",
  "poster-ink",
  "poster-paper",
  "poster-shade",
  "pool-aqua",
  "pool-foam",
  "pool-grout",
  "pool-navy",
  "pool-slate",
  "pool-tile",
  "pool-water",
  "pool-white",
  "riso-blue",
  "riso-blue-soft",
  "riso-fold",
  "riso-paper",
  "riso-sheet",
  "slate",
  "slate-deep",
  "slate-raised",
  "stage-curtain",
  "stage-line",
  "stage-light",
  "stage-light-dim",
  "stage-velvet",
  "stage-velvet-deep",
  "stage-velvet-raised",
  "sunrise-clay",
  "sunrise-cocoa",
  "sunrise-cream",
  "sunrise-line",
  "sunrise-paper",
  "sunrise-peach",
  "sunrise-sand",
] as const;
type SwatchKey = (typeof SWATCH_KEYS)[number];

/** Each swatch's colour. */
const SWATCHES = {
  "botanical-cream": [0.955, 0.025, 95],
  "botanical-green": [0.28, 0.045, 155],
  "botanical-kraft": [0.885, 0.045, 75],
  "botanical-line": [0.8, 0.035, 115],
  "botanical-moss": [0.44, 0.04, 145],
  "botanical-sheet": [0.982, 0.014, 95],
  chalk: [0.955, 0.01, 95],
  "chalk-dim": [0.82, 0.015, 95],
  "chalk-line": [0.46, 0.022, 165],
  "frame-wood": [0.42, 0.075, 55],
  "pool-aqua": [0.935, 0.032, 210],
  "pool-foam": [0.93, 0.03, 210],
  "pool-grout": [0.86, 0.025, 215],
  "pool-navy": [0.27, 0.07, 250],
  "pool-slate": [0.45, 0.05, 245],
  "pool-tile": [0.975, 0.01, 215],
  "pool-water": [0.46, 0.11, 232],
  "pool-white": [0.995, 0.004, 215],
  "poster-card": [0.975, 0.02, 85],
  "poster-dust": [0.84, 0.03, 85],
  "poster-grey": [0.4, 0.02, 40],
  "poster-ink": [0.18, 0.02, 25],
  "poster-paper": [0.94, 0.035, 85],
  "poster-shade": [0.9, 0.04, 82],
  "riso-blue": [0.33, 0.13, 270],
  "riso-blue-soft": [0.46, 0.09, 270],
  "riso-fold": [0.92, 0.025, 88],
  "riso-paper": [0.955, 0.02, 90],
  "riso-sheet": [0.985, 0.012, 90],
  slate: [0.255, 0.022, 168],
  "slate-deep": [0.215, 0.02, 168],
  "slate-raised": [0.3, 0.024, 168],
  "stage-curtain": [0.24, 0.1, 18],
  "stage-light": [0.965, 0.015, 85],
  "stage-light-dim": [0.82, 0.02, 60],
  "stage-line": [0.36, 0.05, 330],
  "stage-velvet": [0.17, 0.035, 330],
  "stage-velvet-deep": [0.14, 0.03, 330],
  "stage-velvet-raised": [0.225, 0.04, 330],
  "sunrise-clay": [0.46, 0.045, 40],
  "sunrise-cocoa": [0.3, 0.045, 35],
  "sunrise-cream": [0.975, 0.02, 75],
  "sunrise-line": [0.885, 0.03, 60],
  "sunrise-paper": [0.995, 0.008, 75],
  "sunrise-peach": [0.925, 0.05, 62],
  "sunrise-sand": [0.948, 0.03, 70],
} as const satisfies Record<SwatchKey, Oklch>;

/** Colours that follow the studio's accent instead of a fixed swatch. */
const ACCENT_REFS = ["accent", "on-accent", "accent-ink", "accent-soft"] as const;
type AccentRef = (typeof ACCENT_REFS)[number];
type ColorRef = SwatchKey | AccentRef;

/**
 * The accent swatches on a studio page. `fill` is a button or band with
 * `onFill` text on it; `ink` is accent-coloured text on a light ground, `glow`
 * on a dark one. A few accents read differently on dark grounds (`night`).
 * The manage app keeps its own, lighter versions in `app.css`.
 */
type AccentSwatch = {
  fill: Oklch;
  glow: Oklch;
  ink: Oklch;
  night: { fill: Oklch; onFill: Oklch } | null;
  onFill: Oklch;
};

const ACCENT_SWATCHES = {
  clay: {
    fill: [0.53, 0.13, 42],
    glow: [0.8, 0.1, 50],
    ink: [0.43, 0.12, 42],
    night: null,
    onFill: [0.99, 0.01, 60],
  },
  coral: {
    fill: [0.56, 0.17, 30],
    glow: [0.8, 0.11, 30],
    ink: [0.46, 0.15, 30],
    night: null,
    onFill: [0.99, 0.01, 30],
  },
  forest: {
    fill: [0.47, 0.1, 152],
    glow: [0.8, 0.11, 152],
    ink: [0.4, 0.09, 152],
    night: null,
    onFill: [0.99, 0.01, 150],
  },
  ink: {
    fill: [0.3, 0.03, 265],
    glow: [0.88, 0.02, 265],
    ink: [0.3, 0.03, 265],
    night: { fill: [0.9, 0.02, 265], onFill: [0.2, 0.02, 265] },
    onFill: [0.98, 0.005, 265],
  },
  ocean: {
    fill: [0.51, 0.14, 252],
    glow: [0.8, 0.09, 245],
    ink: [0.43, 0.13, 255],
    night: null,
    onFill: [0.99, 0.01, 250],
  },
  ochre: {
    fill: [0.79, 0.14, 80],
    glow: [0.84, 0.13, 85],
    ink: [0.45, 0.09, 65],
    night: null,
    onFill: [0.22, 0.04, 70],
  },
  plum: {
    fill: [0.46, 0.13, 330],
    glow: [0.8, 0.1, 330],
    ink: [0.42, 0.13, 330],
    night: null,
    onFill: [0.98, 0.01, 330],
  },
  rose: {
    fill: [0.54, 0.16, 5],
    glow: [0.8, 0.1, 5],
    ink: [0.45, 0.14, 5],
    night: null,
    onFill: [0.99, 0.01, 5],
  },
  teal: {
    fill: [0.48, 0.085, 195],
    glow: [0.8, 0.08, 190],
    ink: [0.41, 0.075, 195],
    night: null,
    onFill: [0.99, 0.01, 190],
  },
} as const satisfies Record<AccentKey, AccentSwatch>;

/** The self-hosted faces a theme may set in (imported in `studio-site.css`). */
const FONT_KEYS = [
  "alfa-slab",
  "anton",
  "archivo",
  "barlow",
  "barlow-condensed",
  "big-shoulders",
  "big-shoulders-stencil",
  "bricolage",
  "cabin-sketch",
  "caveat",
  "fraunces",
  "instrument-sans",
  "limelight",
  "manrope",
  "nunito",
  "permanent-marker",
  "space-grotesk",
  "space-mono",
  "young-serif",
] as const;
type FontKey = (typeof FONT_KEYS)[number];

/** How each face sets as a display face. */
const FONTS = {
  "alfa-slab": { leading: 0.95, stack: '"Alfa Slab One", Rockwell, Georgia, serif', weight: 400 },
  anton: { leading: 0.9, stack: '"Anton", Impact, "Haettenschweiler", sans-serif', weight: 400 },
  archivo: {
    leading: 1,
    stack: '"Archivo Variable", "Helvetica Neue", Arial, sans-serif',
    weight: 800,
  },
  barlow: { leading: 1, stack: '"Barlow", "Helvetica Neue", Arial, sans-serif', weight: 700 },
  "barlow-condensed": {
    leading: 0.92,
    stack: '"Barlow Condensed", "Arial Narrow", sans-serif',
    weight: 700,
  },
  "big-shoulders": {
    leading: 0.88,
    stack: '"Big Shoulders Display Variable", "Arial Narrow", sans-serif',
    weight: 850,
  },
  "big-shoulders-stencil": {
    leading: 0.88,
    stack: '"Big Shoulders Stencil Display Variable", "Arial Narrow", sans-serif',
    weight: 800,
  },
  bricolage: {
    leading: 0.92,
    stack: '"Bricolage Grotesque Variable", "Helvetica Neue", Arial, sans-serif',
    weight: 800,
  },
  "cabin-sketch": {
    leading: 1,
    stack: '"Cabin Sketch", "Chalkboard SE", "Comic Sans MS", cursive',
    weight: 700,
  },
  caveat: {
    leading: 1,
    stack: '"Caveat Variable", "Bradley Hand", "Segoe Print", cursive',
    weight: 600,
  },
  fraunces: {
    leading: 1.02,
    stack: '"Fraunces Variable", "Iowan Old Style", Georgia, serif',
    weight: 520,
  },
  "instrument-sans": {
    leading: 1,
    stack: '"Instrument Sans Variable", "Helvetica Neue", Arial, sans-serif',
    weight: 650,
  },
  limelight: { leading: 1.02, stack: '"Limelight", "Didot", Georgia, serif', weight: 400 },
  manrope: {
    leading: 1,
    stack: '"Manrope Variable", "Avenir Next", system-ui, sans-serif',
    weight: 700,
  },
  nunito: {
    leading: 1,
    stack: '"Nunito Variable", "Avenir Next", system-ui, sans-serif',
    weight: 800,
  },
  "permanent-marker": {
    leading: 1.05,
    stack: '"Permanent Marker", "Marker Felt", "Comic Sans MS", cursive',
    weight: 400,
  },
  "space-grotesk": {
    leading: 0.95,
    stack: '"Space Grotesk Variable", ui-monospace, sans-serif',
    weight: 650,
  },
  "space-mono": { leading: 1, stack: '"Space Mono", ui-monospace, Menlo, monospace', weight: 700 },
  "young-serif": {
    leading: 1.04,
    stack: '"Young Serif", "Iowan Old Style", Georgia, serif',
    weight: 400,
  },
} as const satisfies Record<FontKey, { leading: number; stack: string; weight: number }>;

/**
 * The hand-made part of a look: the hero's composition and the touches on
 * cards, tickets and section heads (`data-motif` in `studio-site.css`).
 *
 * @internal
 */
export const MOTIF_KEYS = [
  "sunrise",
  "chalk",
  "fightbill",
  "riso",
  "lanes",
  "linocut",
  "marquee",
] as const;
export type MotifKey = (typeof MOTIF_KEYS)[number];

/** The ground's texture (`data-pattern` in `studio-site.css`). */
const PATTERN_KEYS = ["none", "dust", "grain", "halftone", "sparkle", "tiles", "weave"] as const;
type PatternKey = (typeof PATTERN_KEYS)[number];

/* ----------------------------------------------------------------- schema */

const swatchRef = z.enum(SWATCH_KEYS);
const colorRef = z.enum([...SWATCH_KEYS, ...ACCENT_REFS]);
const fontKey = z.enum(FONT_KEYS);

/**
 * A theme, as data. Everything is a key from a closed list, so a token object
 * from anywhere (a later AI remix, say) can be parsed with this before it
 * reaches a page.
 *
 * @internal
 */
export const themeTokensSchema = z.strictObject({
  accentSoft: z.enum(["faint", "soft", "strong"]),
  border: z.enum(["none", "hairline", "bold", "heavy"]),
  buttons: z.enum(["pill", "match", "square"]),
  display: z.strictObject({
    case: z.enum(["none", "upper"]),
    italic: z.boolean(),
    scale: z.enum(["large", "huge", "giant"]),
    tracking: z.enum(["tight", "snug", "normal", "wide"]),
  }),
  fonts: z.strictObject({ body: fontKey, display: fontKey, label: fontKey, note: fontKey }),
  label: z.strictObject({
    case: z.enum(["none", "upper"]),
    tracking: z.enum(["normal", "wide", "wider"]),
  }),
  motif: z.enum(MOTIF_KEYS),
  palette: z.strictObject({
    /** The ground is always a swatch: the accent's tints are mixed into it. */
    bg: swatchRef,
    headerBg: colorRef,
    headerInk: colorRef,
    heroBg: colorRef,
    heroInk: colorRef,
    heroMuted: colorRef,
    ink: colorRef,
    line: colorRef,
    muted: colorRef,
    sunken: colorRef,
    surface: colorRef,
  }),
  pattern: z.enum(PATTERN_KEYS),
  radius: z.enum(["none", "sm", "md", "lg", "xl"]),
  scheme: z.enum(["light", "dark"]),
  shadow: z.enum(["none", "soft", "sticker", "offset", "offset-accent", "glow"]),
});
export type ThemeTokens = z.infer<typeof themeTokensSchema>;

/* ----------------------------------------------------------------- themes */

/**
 * The designed themes a coach picks from (`studios.theme`).
 *
 * @internal
 */
export const THEMES = {
  botanical: {
    accentSoft: "soft",
    border: "hairline",
    buttons: "pill",
    display: { case: "none", italic: false, scale: "huge", tracking: "snug" },
    fonts: {
      body: "instrument-sans",
      display: "young-serif",
      label: "instrument-sans",
      note: "caveat",
    },
    label: { case: "upper", tracking: "wider" },
    motif: "linocut",
    palette: {
      bg: "botanical-cream",
      headerBg: "botanical-cream",
      headerInk: "botanical-green",
      heroBg: "botanical-cream",
      heroInk: "botanical-green",
      heroMuted: "botanical-moss",
      ink: "botanical-green",
      line: "botanical-line",
      muted: "botanical-moss",
      sunken: "botanical-kraft",
      surface: "botanical-sheet",
    },
    pattern: "grain",
    radius: "sm",
    scheme: "light",
    shadow: "none",
  },
  chalkboard: {
    accentSoft: "soft",
    border: "bold",
    buttons: "match",
    display: { case: "none", italic: false, scale: "huge", tracking: "normal" },
    fonts: {
      body: "barlow",
      display: "cabin-sketch",
      label: "barlow-condensed",
      note: "permanent-marker",
    },
    label: { case: "upper", tracking: "wide" },
    motif: "chalk",
    palette: {
      bg: "slate",
      headerBg: "frame-wood",
      headerInk: "chalk",
      heroBg: "slate",
      heroInk: "chalk",
      heroMuted: "chalk-dim",
      ink: "chalk",
      line: "chalk-line",
      muted: "chalk-dim",
      sunken: "slate-deep",
      surface: "slate-raised",
    },
    pattern: "dust",
    radius: "sm",
    scheme: "dark",
    shadow: "none",
  },
  fightnight: {
    accentSoft: "strong",
    border: "heavy",
    buttons: "square",
    display: { case: "upper", italic: false, scale: "giant", tracking: "normal" },
    fonts: { body: "archivo", display: "anton", label: "alfa-slab", note: "alfa-slab" },
    label: { case: "upper", tracking: "wide" },
    motif: "fightbill",
    palette: {
      bg: "poster-paper",
      headerBg: "poster-ink",
      headerInk: "poster-paper",
      heroBg: "poster-ink",
      heroInk: "poster-paper",
      heroMuted: "poster-dust",
      ink: "poster-ink",
      line: "poster-ink",
      muted: "poster-grey",
      sunken: "poster-shade",
      surface: "poster-card",
    },
    pattern: "halftone",
    radius: "none",
    scheme: "light",
    shadow: "offset",
  },
  pool: {
    accentSoft: "faint",
    border: "bold",
    buttons: "match",
    display: { case: "upper", italic: false, scale: "giant", tracking: "normal" },
    fonts: {
      body: "manrope",
      display: "big-shoulders",
      label: "big-shoulders-stencil",
      note: "big-shoulders-stencil",
    },
    label: { case: "upper", tracking: "wide" },
    motif: "lanes",
    palette: {
      bg: "pool-tile",
      headerBg: "pool-navy",
      headerInk: "pool-white",
      heroBg: "pool-water",
      heroInk: "pool-white",
      heroMuted: "pool-foam",
      ink: "pool-navy",
      line: "pool-grout",
      muted: "pool-slate",
      sunken: "pool-aqua",
      surface: "pool-white",
    },
    pattern: "tiles",
    radius: "md",
    scheme: "light",
    shadow: "soft",
  },
  riso: {
    accentSoft: "soft",
    border: "bold",
    buttons: "square",
    display: { case: "upper", italic: false, scale: "giant", tracking: "tight" },
    fonts: {
      body: "bricolage",
      display: "bricolage",
      label: "space-mono",
      note: "permanent-marker",
    },
    label: { case: "upper", tracking: "normal" },
    motif: "riso",
    palette: {
      bg: "riso-paper",
      headerBg: "riso-paper",
      headerInk: "riso-blue",
      heroBg: "riso-paper",
      heroInk: "riso-blue",
      heroMuted: "riso-blue-soft",
      ink: "riso-blue",
      line: "riso-blue",
      muted: "riso-blue-soft",
      sunken: "riso-fold",
      surface: "riso-sheet",
    },
    pattern: "grain",
    radius: "none",
    scheme: "light",
    shadow: "offset-accent",
  },
  stage: {
    accentSoft: "strong",
    border: "hairline",
    buttons: "pill",
    display: { case: "none", italic: false, scale: "huge", tracking: "snug" },
    fonts: {
      body: "instrument-sans",
      display: "limelight",
      label: "space-grotesk",
      note: "limelight",
    },
    label: { case: "upper", tracking: "wider" },
    motif: "marquee",
    palette: {
      bg: "stage-velvet",
      headerBg: "stage-velvet-deep",
      headerInk: "stage-light",
      heroBg: "stage-curtain",
      heroInk: "stage-light",
      heroMuted: "stage-light-dim",
      ink: "stage-light",
      line: "stage-line",
      muted: "stage-light-dim",
      sunken: "stage-velvet-deep",
      surface: "stage-velvet-raised",
    },
    pattern: "sparkle",
    radius: "md",
    scheme: "dark",
    shadow: "glow",
  },
  sunrise: {
    accentSoft: "soft",
    border: "none",
    buttons: "pill",
    display: { case: "none", italic: false, scale: "huge", tracking: "tight" },
    fonts: { body: "nunito", display: "fraunces", label: "nunito", note: "caveat" },
    label: { case: "upper", tracking: "wide" },
    motif: "sunrise",
    palette: {
      bg: "sunrise-cream",
      headerBg: "sunrise-cream",
      headerInk: "sunrise-cocoa",
      heroBg: "sunrise-peach",
      heroInk: "sunrise-cocoa",
      heroMuted: "sunrise-clay",
      ink: "sunrise-cocoa",
      line: "sunrise-line",
      muted: "sunrise-clay",
      sunken: "sunrise-sand",
      surface: "sunrise-paper",
    },
    pattern: "weave",
    radius: "xl",
    scheme: "light",
    shadow: "sticker",
  },
} as const satisfies Record<ThemeKey, ThemeTokens>;

/** The tokens for a stored theme key. */
export function themeTokens(theme: ThemeKey): ThemeTokens {
  return THEMES[theme];
}

/* -------------------------------------------------------------- resolving */

type PaletteRole = keyof ThemeTokens["palette"];

/**
 * Every colour a page paints with, resolved for one accent.
 *
 * @internal
 */
export type ResolvedPalette = Record<PaletteRole, Oklch> & {
  accent: Oklch;
  accentInk: Oklch;
  accentSoft: Oklch;
  onAccent: Oklch;
};

const SOFT_AMOUNT = { faint: 0.1, soft: 0.18, strong: 0.28 } as const satisfies Record<
  ThemeTokens["accentSoft"],
  number
>;

/**
 * The theme's colours with the accent filled in, as concrete OKLCH values.
 *
 * @internal
 */
export function resolvePalette(opts: { accent: AccentKey; tokens: ThemeTokens }): ResolvedPalette {
  const tokens = opts.tokens;
  const swatch: AccentSwatch = ACCENT_SWATCHES[opts.accent];
  const dark = tokens.scheme === "dark";
  const fill = dark && swatch.night ? swatch.night : swatch;
  const bg: Oklch = SWATCHES[tokens.palette.bg];
  const accent = {
    accent: fill.fill,
    "accent-ink": dark ? swatch.glow : swatch.ink,
    "accent-soft": mixOklab({ amount: SOFT_AMOUNT[tokens.accentSoft], from: bg, to: fill.fill }),
    "on-accent": fill.onFill,
  } satisfies Record<AccentRef, Oklch>;
  const pick = (ref: ColorRef): Oklch => (isAccentRef(ref) ? accent[ref] : SWATCHES[ref]);
  const palette = tokens.palette;
  return {
    accent: accent.accent,
    accentInk: accent["accent-ink"],
    accentSoft: accent["accent-soft"],
    bg,
    headerBg: pick(palette.headerBg),
    headerInk: pick(palette.headerInk),
    heroBg: pick(palette.heroBg),
    heroInk: pick(palette.heroInk),
    heroMuted: pick(palette.heroMuted),
    ink: pick(palette.ink),
    line: pick(palette.line),
    muted: pick(palette.muted),
    onAccent: accent["on-accent"],
    sunken: pick(palette.sunken),
    surface: pick(palette.surface),
  };
}

function isAccentRef(ref: ColorRef): ref is AccentRef {
  return ACCENT_REFS.some((key) => key === ref);
}

const RADII = {
  lg: ["1.25rem", "0.8rem"],
  md: ["0.75rem", "0.5rem"],
  none: ["0", "0"],
  sm: ["0.35rem", "0.2rem"],
  xl: ["2rem", "1.25rem"],
} as const satisfies Record<ThemeTokens["radius"], readonly [string, string]>;

const BORDERS = {
  bold: "2px",
  hairline: "1px",
  heavy: "3px",
  none: "0px",
} as const satisfies Record<ThemeTokens["border"], string>;

const SHADOWS = {
  glow: [
    "0 0 0 1px color-mix(in oklab, var(--site-accent) 35%, transparent), 0 24px 60px -30px color-mix(in oklab, var(--site-accent) 80%, transparent)",
    "0 0 0 1px color-mix(in oklab, var(--site-accent) 70%, transparent), 0 26px 70px -22px color-mix(in oklab, var(--site-accent) 90%, transparent)",
    "-3px",
  ],
  none: ["none", "none", "0px"],
  offset: ["5px 5px 0 var(--site-ink)", "8px 8px 0 var(--site-accent)", "-3px"],
  "offset-accent": ["6px 6px 0 var(--site-accent)", "9px 9px 0 var(--site-accent)", "-3px"],
  soft: [
    "0 1px 2px oklch(0.2 0.03 240 / 0.06), 0 16px 36px -20px oklch(0.3 0.06 240 / 0.35)",
    "0 1px 2px oklch(0.2 0.03 240 / 0.08), 0 24px 48px -20px oklch(0.3 0.06 240 / 0.45)",
    "-3px",
  ],
  sticker: [
    "0 2px 0 oklch(0.3 0.04 40 / 0.06), 0 14px 30px -16px oklch(0.35 0.06 40 / 0.45)",
    "0 3px 0 oklch(0.3 0.04 40 / 0.08), 0 22px 40px -18px oklch(0.35 0.06 40 / 0.55)",
    "-4px",
  ],
} as const satisfies Record<ThemeTokens["shadow"], readonly [string, string, string]>;

const HERO_SIZES = {
  giant: ["clamp(3.75rem, 14vw, 11rem)", "clamp(2.4rem, 6vw, 4.25rem)"],
  huge: ["clamp(3rem, 9.5vw, 7.5rem)", "clamp(2rem, 4.6vw, 3.4rem)"],
  large: ["clamp(2.75rem, 7.5vw, 5.75rem)", "clamp(1.7rem, 3.4vw, 2.5rem)"],
} as const satisfies Record<ThemeTokens["display"]["scale"], readonly [string, string]>;

const DISPLAY_TRACKING = {
  normal: "0",
  snug: "-0.02em",
  tight: "-0.035em",
  wide: "0.03em",
} as const satisfies Record<ThemeTokens["display"]["tracking"], string>;

const LABEL_TRACKING = {
  normal: "0.02em",
  wide: "0.1em",
  wider: "0.2em",
} as const satisfies Record<ThemeTokens["label"]["tracking"], string>;

/** Fraunces' soft, rounded cut; every other face sets as it comes. */
function variation(font: FontKey): string {
  return font === "fraunces" ? '"SOFT" 100, "opsz" 120, "WONK" 0' : "normal";
}

/** CSS custom properties keyed by name, ready for a `style` prop. */
type ThemeStyle = CSSProperties & Record<`--${string}`, string>;

/**
 * The page's CSS custom properties for a theme in an accent.
 *
 * @internal
 */
export function themeStyle(opts: { accent: AccentKey; tokens: ThemeTokens }): ThemeStyle {
  const tokens = opts.tokens;
  const colors = resolvePalette(opts);
  const display = FONTS[tokens.fonts.display];
  const radius = RADII[tokens.radius];
  const shadow = SHADOWS[tokens.shadow];
  const sizes = HERO_SIZES[tokens.display.scale];
  const buttonRadius =
    tokens.buttons === "pill" ? "999px" : tokens.buttons === "square" ? "0" : radius[1];
  return {
    "--site-accent": cssOklch(colors.accent),
    "--site-accent-ink": cssOklch(colors.accentInk),
    "--site-accent-soft": cssOklch(colors.accentSoft),
    "--site-bg": cssOklch(colors.bg),
    "--site-border": BORDERS[tokens.border],
    "--site-button-radius": buttonRadius,
    "--site-card-border": tokens.border === "none" ? "transparent" : cssOklch(colors.line),
    "--site-display-case": tokens.display.case === "upper" ? "uppercase" : "none",
    "--site-display-leading": String(display.leading),
    "--site-display-style": tokens.display.italic ? "italic" : "normal",
    "--site-display-tracking": DISPLAY_TRACKING[tokens.display.tracking],
    "--site-display-variation": variation(tokens.fonts.display),
    "--site-display-weight": String(display.weight),
    "--site-font-body": FONTS[tokens.fonts.body].stack,
    "--site-font-display": display.stack,
    "--site-font-note": FONTS[tokens.fonts.note].stack,
    "--site-header-bg": cssOklch(colors.headerBg),
    "--site-header-ink": cssOklch(colors.headerInk),
    "--site-heading-size": sizes[1],
    "--site-hero-bg": cssOklch(colors.heroBg),
    "--site-hero-ink": cssOklch(colors.heroInk),
    "--site-hero-muted": cssOklch(colors.heroMuted),
    "--site-hero-size": sizes[0],
    "--site-ink": cssOklch(colors.ink),
    "--site-label-case": tokens.label.case === "upper" ? "uppercase" : "none",
    "--site-label-font": FONTS[tokens.fonts.label].stack,
    "--site-label-tracking": LABEL_TRACKING[tokens.label.tracking],
    "--site-lift": shadow[2],
    "--site-line": cssOklch(colors.line),
    "--site-muted": cssOklch(colors.muted),
    "--site-on-accent": cssOklch(colors.onAccent),
    "--site-radius": radius[0],
    "--site-radius-sm": radius[1],
    "--site-shadow": shadow[0],
    "--site-shadow-hover": shadow[1],
    "--site-sunken": cssOklch(colors.sunken),
    "--site-surface": cssOklch(colors.surface),
  };
}

/** Everything a themed element carries: the keys as data attributes, and the generated variables. */
export type StudioThemeAttributes = {
  "data-accent": AccentKey;
  "data-motif": MotifKey;
  "data-pattern": PatternKey;
  "data-scheme": ThemeTokens["scheme"];
  "data-studio-theme": ThemeKey;
  style: ThemeStyle;
};

/**
 * The attributes that theme an element and everything inside it: spread on
 * `<body>` for a studio page (so portalled dialogs match), or on a preview.
 */
export function studioThemeAttributes(look: {
  accent: AccentKey;
  theme: ThemeKey;
}): StudioThemeAttributes {
  const tokens = themeTokens(look.theme);
  return {
    "data-accent": look.accent,
    "data-motif": tokens.motif,
    "data-pattern": tokens.pattern,
    "data-scheme": tokens.scheme,
    "data-studio-theme": look.theme,
    style: themeStyle({ accent: look.accent, tokens }),
  };
}
