import chalkCss from "@/components/brands/chalk/chalk.css?url";
import lapCss from "@/components/brands/lap/lap.css?url";
import punchCss from "@/components/brands/punch/punch.css?url";
import todayCss from "@/components/brands/today/today.css?url";
import weaveCss from "@/components/brands/weave/weave.css?url";
import { m } from "@/paraglide/messages";

/**
 * The brand directions the coming-soon page can wear, in the order the picker
 * lists them. `plum` is the look marvetta.com launched with and the only one
 * production serves; the rest are candidates to choose from on previews.
 */
export const BRAND_KEYS = ["plum", "punch", "chalk", "lap", "weave", "today"] as const;

export type BrandKey = (typeof BRAND_KEYS)[number];

/** What production renders, and what every other build falls back to. */
export const DEFAULT_BRAND: BrandKey = "plum";

/**
 * A brand's own colours beyond the shadcn set: the motif's inks (card stock,
 * chalk, tartan, thread, …), as `--name: value` custom properties its
 * stylesheet reads.
 */
type MotifColors = Readonly<Record<`--${string}`, string>>;

/**
 * One colour scheme's tokens. They become the shadcn CSS variables
 * (`--background`, `--primary`, …) so `@workspace/ui` components pick the
 * brand up, plus `--highlight` for each direction's signature accent and the
 * motif's own colours.
 */
export type BrandPalette = {
  accent: string;
  accentForeground: string;
  background: string;
  border: string;
  card: string;
  foreground: string;
  highlight: string;
  highlightForeground: string;
  motif: MotifColors;
  muted: string;
  mutedForeground: string;
  primary: string;
  primaryForeground: string;
  ring: string;
  secondary: string;
  secondaryForeground: string;
};

/** Font stacks, as CSS `font-family` values. */
type BrandFonts = {
  /** Small labels, numerals, handwriting and asides. */
  accent: string;
  body: string;
  /** Wordmark and headings. */
  display: string;
};

/** A full brand direction: everything the product needs to wear it. */
export type Brand = {
  dark: BrandPalette;
  /** Served from `public/`. */
  favicon: string;
  fonts: BrandFonts;
  key: BrandKey;
  light: BrandPalette;
  name: () => string;
  /** Corner radius for cards and controls, as a CSS length. */
  radius: string;
  rationale: () => string;
  /**
   * The brand's own stylesheet (its fonts, motif and motion), linked from the
   * head only while the brand is showing. `null` when `app.css` has it all.
   */
  stylesheet: string | null;
  /** `<meta name="theme-color">`: one colour, since the head dedupes by name. */
  themeColor: string;
};

const sans = `"Avenir Next", "Segoe UI", system-ui, sans-serif`;
const serif = `"Iowan Old Style", "Palatino Linotype", Palatino, serif`;
const mono = `ui-monospace, "SF Mono", Menlo, monospace`;
const hand = `"Comic Sans MS", "Marker Felt", cursive`;

const plum: Brand = {
  dark: {
    accent: "oklch(0.3 0.04 340)",
    accentForeground: "oklch(0.95 0.01 60)",
    background: "oklch(0.17 0.02 330)",
    border: "oklch(0.32 0.03 330)",
    card: "oklch(0.21 0.025 330)",
    foreground: "oklch(0.95 0.01 60)",
    highlight: "oklch(0.45 0.12 345)",
    highlightForeground: "oklch(0.95 0.01 60)",
    motif: {},
    muted: "oklch(0.25 0.025 330)",
    mutedForeground: "oklch(0.74 0.03 340)",
    primary: "oklch(0.78 0.11 345)",
    primaryForeground: "oklch(0.2 0.04 340)",
    ring: "oklch(0.7 0.1 345)",
    secondary: "oklch(0.27 0.03 330)",
    secondaryForeground: "oklch(0.93 0.015 60)",
  },
  favicon: "/favicon.svg",
  fonts: {
    accent: `"Source Sans 3 Variable", ${sans}`,
    body: `"Source Sans 3 Variable", ${sans}`,
    display: `"Source Serif 4 Variable", ${serif}`,
  },
  key: "plum",
  light: {
    accent: "oklch(0.93 0.03 340)",
    accentForeground: "oklch(0.28 0.06 340)",
    background: "oklch(0.975 0.01 60)",
    border: "oklch(0.88 0.02 340)",
    card: "oklch(0.99 0.006 60)",
    foreground: "oklch(0.22 0.03 330)",
    highlight: "oklch(0.8 0.1 20)",
    highlightForeground: "oklch(0.22 0.03 330)",
    motif: {},
    muted: "oklch(0.95 0.012 60)",
    mutedForeground: "oklch(0.48 0.03 330)",
    primary: "oklch(0.42 0.12 340)",
    primaryForeground: "oklch(0.98 0.01 60)",
    ring: "oklch(0.55 0.12 340)",
    secondary: "oklch(0.94 0.02 340)",
    secondaryForeground: "oklch(0.3 0.06 340)",
  },
  name: () => m.brand_plum_name(),
  radius: "0.75rem",
  rationale: () => m.brand_plum_rationale(),
  stylesheet: null,
  themeColor: "#6B2C5A",
};

/** Cobalt page, butter-yellow card stock, tomato stamp ink. */
const punch: Brand = {
  dark: {
    accent: "#FF9EC7",
    accentForeground: "#141A3D",
    background: "#0E1335",
    border: "#05081C",
    card: "#F4C94A",
    foreground: "#FFF4DC",
    highlight: "#F4C94A",
    highlightForeground: "#141A3D",
    motif: {
      "--punch-band": "#3B1D4A",
      "--punch-band-ink": "#FFE0EE",
      "--punch-card": "#F4C94A",
      "--punch-card-deep": "#D9A929",
      "--punch-hole": "#0E1335",
      "--punch-ink": "#141A3D",
      "--punch-paper": "#FFF1CF",
      "--punch-pink": "#FF9EC7",
      "--punch-shadow": "#05081C",
      "--punch-stamp": "#FF5B3D",
    },
    muted: "#1A2156",
    mutedForeground: "#C7CFFF",
    primary: "#FF5B3D",
    primaryForeground: "#FFF4DC",
    ring: "#F4C94A",
    secondary: "#1A2156",
    secondaryForeground: "#FFF4DC",
  },
  favicon: "/brands/punch.svg",
  fonts: {
    accent: `"Courier Prime", ${mono}`,
    body: `"DM Sans Variable", ${sans}`,
    display: `"Bowlby One", Impact, ${sans}`,
  },
  key: "punch",
  light: {
    accent: "#FF9EC7",
    accentForeground: "#141A3D",
    background: "#2747D6",
    border: "#141A3D",
    card: "#FFD54A",
    foreground: "#FFF6E0",
    highlight: "#FFD54A",
    highlightForeground: "#141A3D",
    motif: {
      "--punch-band": "#FF9EC7",
      "--punch-band-ink": "#141A3D",
      "--punch-card": "#FFD54A",
      "--punch-card-deep": "#E8B526",
      "--punch-hole": "#2747D6",
      "--punch-ink": "#141A3D",
      "--punch-paper": "#FFF3D1",
      "--punch-pink": "#FF9EC7",
      "--punch-shadow": "#141A3D",
      "--punch-stamp": "#E8402A",
    },
    muted: "#1F3BB8",
    mutedForeground: "#D6DEFF",
    primary: "#E8402A",
    primaryForeground: "#FFF6E0",
    ring: "#FFD54A",
    secondary: "#1F3BB8",
    secondaryForeground: "#FFF6E0",
  },
  name: () => m.brand_punch_name(),
  radius: "0.875rem",
  rationale: () => m.brand_punch_rationale(),
  stylesheet: punchCss,
  themeColor: "#2747D6",
};

/** A green slate in light mode, a black one in dark, with coloured chalk. */
const chalk: Brand = {
  dark: {
    accent: "#FFA3BF",
    accentForeground: "#16191B",
    background: "#16191B",
    border: "#3A3F42",
    card: "#1E2224",
    foreground: "#F3F0E6",
    highlight: "#FFE07A",
    highlightForeground: "#16191B",
    motif: {
      "--chalk-blue": "#9ED8FF",
      "--chalk-board": "#16191B",
      "--chalk-board-glow": "#2A2F31",
      "--chalk-frame": "#6E4426",
      "--chalk-frame-light": "#8C5A34",
      "--chalk-mint": "#A8F0C6",
      "--chalk-pink": "#FFA3BF",
      "--chalk-wall": "#0B0C0D",
      "--chalk-white": "#F3F0E6",
      "--chalk-yellow": "#FFE07A",
    },
    muted: "#22272A",
    mutedForeground: "#BDB9AE",
    primary: "#FFE07A",
    primaryForeground: "#16191B",
    ring: "#FFE07A",
    secondary: "#22272A",
    secondaryForeground: "#F3F0E6",
  },
  favicon: "/brands/chalk.svg",
  fonts: {
    accent: `"Caveat Variable", ${hand}`,
    body: `"Nunito Variable", ${sans}`,
    display: `"Cabin Sketch", ${hand}`,
  },
  key: "chalk",
  light: {
    accent: "#FFA3BF",
    accentForeground: "#1F3D33",
    background: "#22463A",
    border: "#3F6356",
    card: "#28503F",
    foreground: "#F6F3EA",
    highlight: "#FFE07A",
    highlightForeground: "#1F3D33",
    motif: {
      "--chalk-blue": "#A8DEFF",
      "--chalk-board": "#22463A",
      "--chalk-board-glow": "#2F5A4A",
      "--chalk-frame": "#B87A42",
      "--chalk-frame-light": "#D9A066",
      "--chalk-mint": "#B5F5CF",
      "--chalk-pink": "#FFB0C8",
      "--chalk-wall": "#F6D9CF",
      "--chalk-white": "#F6F3EA",
      "--chalk-yellow": "#FFE68A",
    },
    muted: "#2B5244",
    mutedForeground: "#CFE0D6",
    primary: "#FFE68A",
    primaryForeground: "#1F3D33",
    ring: "#FFE68A",
    secondary: "#2B5244",
    secondaryForeground: "#F6F3EA",
  },
  name: () => m.brand_chalk_name(),
  radius: "0.5rem",
  rationale: () => m.brand_chalk_rationale(),
  stylesheet: chalkCss,
  themeColor: "#22463A",
};

/** Tartan track, white lane lines, ink and a lime stopwatch. */
const lap: Brand = {
  dark: {
    accent: "#D8452B",
    accentForeground: "#FFF4E8",
    background: "#121110",
    border: "#FFF4E8",
    card: "#1C1A18",
    foreground: "#FFF4E8",
    highlight: "#D6F24B",
    highlightForeground: "#121110",
    motif: {
      "--lap-body": "#FFF4E8",
      "--lap-cream": "#FFF4E8",
      "--lap-face": "#1C1A18",
      "--lap-ink": "#121110",
      "--lap-lane": "rgb(255 244 232 / 0.85)",
      "--lap-lime": "#D6F24B",
      "--lap-page": "#121110",
      "--lap-sky": "#6E8BFF",
      "--lap-tick": "#FFF4E8",
      "--lap-track": "#C63E26",
    },
    muted: "#1C1A18",
    mutedForeground: "#BDB2A6",
    primary: "#D6F24B",
    primaryForeground: "#121110",
    ring: "#D6F24B",
    secondary: "#24211E",
    secondaryForeground: "#FFF4E8",
  },
  favicon: "/brands/lap.svg",
  fonts: {
    accent: `"JetBrains Mono Variable", ${mono}`,
    body: `"Archivo Variable", ${sans}`,
    display: `"Archivo Variable", ${sans}`,
  },
  key: "lap",
  light: {
    accent: "#D8452B",
    accentForeground: "#FFF4E8",
    background: "#FFF4E8",
    border: "#15120F",
    card: "#FFFFFF",
    foreground: "#15120F",
    highlight: "#D6F24B",
    highlightForeground: "#15120F",
    motif: {
      "--lap-body": "#15120F",
      "--lap-cream": "#FFF4E8",
      "--lap-face": "#FFFFFF",
      "--lap-ink": "#15120F",
      "--lap-lane": "rgb(255 255 255 / 0.9)",
      "--lap-lime": "#D6F24B",
      "--lap-page": "#FFF4E8",
      "--lap-sky": "#3C5CF0",
      "--lap-tick": "#15120F",
      "--lap-track": "#D8452B",
    },
    muted: "#F6E6D4",
    mutedForeground: "#5E554C",
    primary: "#15120F",
    primaryForeground: "#D6F24B",
    ring: "#15120F",
    secondary: "#F6E6D4",
    secondaryForeground: "#15120F",
  },
  name: () => m.brand_lap_name(),
  radius: "0.375rem",
  rationale: () => m.brand_lap_rationale(),
  stylesheet: lapCss,
  themeColor: "#D8452B",
};

/** Indigo, saffron, clay and sage threads on cotton. */
const weave: Brand = {
  dark: {
    accent: "#2A2F6B",
    accentForeground: "#F5EDE0",
    background: "#12152F",
    border: "#343A75",
    card: "#1A1E42",
    foreground: "#F5EDE0",
    highlight: "#F0AE48",
    highlightForeground: "#12152F",
    motif: {
      "--weave-blush": "#E9B7A3",
      "--weave-clay": "#D2634A",
      "--weave-cotton": "#F5EDE0",
      "--weave-indigo": "#2B3170",
      "--weave-indigo-deep": "#0B0D24",
      "--weave-saffron": "#F0AE48",
      "--weave-sage": "#9DBB9F",
      "--weave-shadow": "rgb(0 0 0 / 0.45)",
    },
    muted: "#1A1E42",
    mutedForeground: "#B9B5CF",
    primary: "#F0AE48",
    primaryForeground: "#12152F",
    ring: "#F0AE48",
    secondary: "#22265A",
    secondaryForeground: "#F5EDE0",
  },
  favicon: "/brands/weave.svg",
  fonts: {
    accent: `"Figtree Variable", ${sans}`,
    body: `"Figtree Variable", ${sans}`,
    display: `"Young Serif", ${serif}`,
  },
  key: "weave",
  light: {
    accent: "#F4D9B5",
    accentForeground: "#1E2357",
    background: "#F6EEE1",
    border: "#D9CBB4",
    card: "#FFFAF2",
    foreground: "#1E2357",
    highlight: "#E9A23B",
    highlightForeground: "#1E2357",
    motif: {
      "--weave-blush": "#E8B4A0",
      "--weave-clay": "#C24E36",
      "--weave-cotton": "#FFFAF2",
      "--weave-indigo": "#1E2357",
      "--weave-indigo-deep": "#141842",
      "--weave-saffron": "#E9A23B",
      "--weave-sage": "#8FAE93",
      "--weave-shadow": "rgb(30 35 87 / 0.28)",
    },
    muted: "#EFE4D3",
    mutedForeground: "#545A86",
    primary: "#1E2357",
    primaryForeground: "#FFFAF2",
    ring: "#C24E36",
    secondary: "#EFE4D3",
    secondaryForeground: "#1E2357",
  },
  name: () => m.brand_weave_name(),
  radius: "1.25rem",
  rationale: () => m.brand_weave_rationale(),
  stylesheet: weaveCss,
  themeColor: "#1E2357",
};

/** A sky-blue wall, a red date block, mint and butter pages, pencil notes. */
const today: Brand = {
  dark: {
    accent: "#A9E5CB",
    accentForeground: "#1B1A2B",
    background: "#141B33",
    border: "#2C3658",
    card: "#F2EEE2",
    foreground: "#EAF0FA",
    highlight: "#FFD45C",
    highlightForeground: "#1B1A2B",
    motif: {
      "--today-butter": "#F2C94C",
      "--today-ink": "#1B1A2B",
      "--today-mint": "#8FD3B6",
      "--today-paper": "#F2EEE2",
      "--today-paper-edge": "#D6D0BE",
      "--today-pencil": "#3E4F86",
      "--today-red": "#F0503B",
      "--today-wall": "#141B33",
      "--today-wall-shade": "#0E1428",
    },
    muted: "#1C2542",
    mutedForeground: "#AEB9D6",
    primary: "#F0503B",
    primaryForeground: "#FFFDF6",
    ring: "#FFD45C",
    secondary: "#1C2542",
    secondaryForeground: "#EAF0FA",
  },
  favicon: "/brands/today.svg",
  fonts: {
    accent: `"Reenie Beanie", ${hand}`,
    body: `"Bricolage Grotesque Variable", ${sans}`,
    display: `"Bricolage Grotesque Variable", ${sans}`,
  },
  key: "today",
  light: {
    accent: "#A9E5CB",
    accentForeground: "#1B1A2B",
    background: "#CFE4F7",
    border: "#1B1A2B",
    card: "#FFFDF6",
    foreground: "#1B1A2B",
    highlight: "#FFD45C",
    highlightForeground: "#1B1A2B",
    motif: {
      "--today-butter": "#FFD45C",
      "--today-ink": "#1B1A2B",
      "--today-mint": "#A9E5CB",
      "--today-paper": "#FFFDF6",
      "--today-paper-edge": "#E7E1CF",
      "--today-pencil": "#3E4F86",
      "--today-red": "#E5372A",
      "--today-wall": "#CFE4F7",
      "--today-wall-shade": "#B9D5EF",
    },
    muted: "#BCD7F0",
    mutedForeground: "#3A4560",
    primary: "#E5372A",
    primaryForeground: "#FFFDF6",
    ring: "#1B1A2B",
    secondary: "#BCD7F0",
    secondaryForeground: "#1B1A2B",
  },
  name: () => m.brand_today_name(),
  radius: "0.625rem",
  rationale: () => m.brand_today_rationale(),
  stylesheet: todayCss,
  themeColor: "#E5372A",
};

export const brands = {
  chalk,
  lap,
  plum,
  punch,
  today,
  weave,
} as const satisfies Record<BrandKey, Brand>;

export function isBrandKey(value: string | null | undefined): value is BrandKey {
  return BRAND_KEYS.some((key) => key === value);
}

function paletteDeclarations(palette: BrandPalette) {
  const variables = {
    "--accent": palette.accent,
    "--accent-foreground": palette.accentForeground,
    "--background": palette.background,
    "--border": palette.border,
    "--card": palette.card,
    "--card-foreground": palette.foreground,
    "--foreground": palette.foreground,
    "--highlight": palette.highlight,
    "--highlight-foreground": palette.highlightForeground,
    "--input": palette.border,
    "--muted": palette.muted,
    "--muted-foreground": palette.mutedForeground,
    "--popover": palette.card,
    "--popover-foreground": palette.foreground,
    "--primary": palette.primary,
    "--primary-foreground": palette.primaryForeground,
    "--ring": palette.ring,
    "--secondary": palette.secondary,
    "--secondary-foreground": palette.secondaryForeground,
    ...palette.motif,
  } satisfies Record<`--${string}`, string>;
  return Object.entries(variables)
    .map(([name, value]) => `${name}:${value};`)
    .join("");
}

/**
 * The brand's tokens as CSS custom properties, for a `<style>` in the
 * document head. The selectors outrank `:root` and `.dark` in the shared
 * stylesheet, so the order of the two does not matter. Values come from the
 * typed objects above, never from the request.
 */
export function brandStyleSheet(brand: Brand) {
  const selector = `:root[data-brand=${brand.key}]`;
  const shared = [
    `--radius:${brand.radius};`,
    `--brand-font-display:${brand.fonts.display};`,
    `--brand-font-body:${brand.fonts.body};`,
    `--brand-font-accent:${brand.fonts.accent};`,
  ].join("");
  return [
    `${selector}{color-scheme:light;${shared}${paletteDeclarations(brand.light)}}`,
    `${selector}.dark{color-scheme:dark;${paletteDeclarations(brand.dark)}}`,
  ].join("\n");
}
