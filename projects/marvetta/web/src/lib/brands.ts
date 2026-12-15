import { m } from "@/paraglide/messages";

/**
 * The brand directions the coming-soon page can wear, in the order the picker
 * lists them. `plum` is the look marvetta.com launched with and the only one
 * production serves; the rest are candidates to choose from on previews.
 */
export const BRAND_KEYS = ["plum", "studio", "ringside", "atelier", "bloom", "signal"] as const;

export type BrandKey = (typeof BRAND_KEYS)[number];

/** What production renders, and what every other build falls back to. */
export const DEFAULT_BRAND: BrandKey = "plum";

/**
 * One colour scheme's tokens. They become the shadcn CSS variables
 * (`--background`, `--primary`, …) so `@workspace/ui` components pick the
 * brand up, plus `--highlight` for each direction's signature accent.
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
  /** Small labels, numerals and asides. */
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
  /** `<meta name="theme-color">`: one colour, since the head dedupes by name. */
  themeColor: string;
};

const sans = `"Avenir Next", "Segoe UI", system-ui, sans-serif`;
const serif = `"Iowan Old Style", "Palatino Linotype", Palatino, serif`;
const mono = `ui-monospace, "SF Mono", Menlo, monospace`;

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
  themeColor: "#6B2C5A",
};

const studio: Brand = {
  dark: {
    accent: "#283023",
    accentForeground: "#D9E2CF",
    background: "#141413",
    border: "#2E2E2B",
    card: "#1C1C1A",
    foreground: "#EDEBE6",
    highlight: "#A3B394",
    highlightForeground: "#141413",
    muted: "#222220",
    mutedForeground: "#A19F98",
    primary: "#EDEBE6",
    primaryForeground: "#141413",
    ring: "#A3B394",
    secondary: "#252523",
    secondaryForeground: "#EDEBE6",
  },
  favicon: "/brands/studio.svg",
  fonts: {
    accent: `"Instrument Serif", ${serif}`,
    body: `"Instrument Sans Variable", ${sans}`,
    display: `"Instrument Sans Variable", ${sans}`,
  },
  key: "studio",
  light: {
    accent: "#E4E8DF",
    accentForeground: "#2F3A2A",
    background: "#F6F4EF",
    border: "#E2DED5",
    card: "#FFFFFF",
    foreground: "#1C1C1A",
    highlight: "#7C8C6E",
    highlightForeground: "#FFFFFF",
    muted: "#EEEBE4",
    mutedForeground: "#6B6A64",
    primary: "#1C1C1A",
    primaryForeground: "#F6F4EF",
    ring: "#7C8C6E",
    secondary: "#ECE9E2",
    secondaryForeground: "#1C1C1A",
  },
  name: () => m.brand_studio_name(),
  radius: "1rem",
  rationale: () => m.brand_studio_rationale(),
  themeColor: "#1C1C1A",
};

const ringside: Brand = {
  dark: {
    accent: "#D7FF3C",
    accentForeground: "#0A0A0A",
    background: "#0A0A0A",
    border: "#F4F4F0",
    card: "#151515",
    foreground: "#F4F4F0",
    highlight: "#D7FF3C",
    highlightForeground: "#0A0A0A",
    muted: "#1A1A1A",
    mutedForeground: "#A3A39C",
    primary: "#D7FF3C",
    primaryForeground: "#0A0A0A",
    ring: "#D7FF3C",
    secondary: "#1E1E1E",
    secondaryForeground: "#F4F4F0",
  },
  favicon: "/brands/ringside.svg",
  fonts: {
    accent: `"Archivo Variable", ${sans}`,
    body: `"Archivo Variable", ${sans}`,
    display: `Anton, Impact, "Arial Narrow", sans-serif`,
  },
  key: "ringside",
  light: {
    accent: "#D7FF3C",
    accentForeground: "#0A0A0A",
    background: "#F4F4F0",
    border: "#0A0A0A",
    card: "#FFFFFF",
    foreground: "#0A0A0A",
    highlight: "#D7FF3C",
    highlightForeground: "#0A0A0A",
    muted: "#EAEAE4",
    mutedForeground: "#55554F",
    primary: "#0A0A0A",
    primaryForeground: "#D7FF3C",
    ring: "#0A0A0A",
    secondary: "#E8E8E2",
    secondaryForeground: "#0A0A0A",
  },
  name: () => m.brand_ringside_name(),
  radius: "0rem",
  rationale: () => m.brand_ringside_rationale(),
  themeColor: "#0A0A0A",
};

const atelier: Brand = {
  dark: {
    accent: "#3A2A22",
    accentForeground: "#F1E6D8",
    background: "#1E1612",
    border: "#4A382E",
    card: "#271D18",
    foreground: "#F1E6D8",
    highlight: "#E07A55",
    highlightForeground: "#1E1612",
    muted: "#2B201B",
    mutedForeground: "#BCA894",
    primary: "#E07A55",
    primaryForeground: "#1E1612",
    ring: "#E07A55",
    secondary: "#30241E",
    secondaryForeground: "#F1E6D8",
  },
  favicon: "/brands/atelier.svg",
  fonts: {
    accent: `"Fraunces Variable", ${serif}`,
    body: `"DM Sans Variable", ${sans}`,
    display: `"Fraunces Variable", ${serif}`,
  },
  key: "atelier",
  light: {
    accent: "#E9D3C0",
    accentForeground: "#5A2A17",
    background: "#F4ECE1",
    border: "#CDBBA5",
    card: "#FBF6EF",
    foreground: "#2A1E17",
    highlight: "#B2492A",
    highlightForeground: "#FBF6EF",
    muted: "#EFE5D8",
    mutedForeground: "#6E5C4F",
    primary: "#B2492A",
    primaryForeground: "#FBF6EF",
    ring: "#B2492A",
    secondary: "#EADFCF",
    secondaryForeground: "#2A1E17",
  },
  name: () => m.brand_atelier_name(),
  radius: "0.25rem",
  rationale: () => m.brand_atelier_rationale(),
  themeColor: "#B2492A",
};

const bloom: Brand = {
  dark: {
    accent: "#7C5CDB",
    accentForeground: "#FFFFFF",
    background: "#1E1027",
    border: "#4A3160",
    card: "#2A1836",
    foreground: "#FFF1E8",
    highlight: "#FFC93C",
    highlightForeground: "#1E1027",
    muted: "#2D1B3A",
    mutedForeground: "#C7B3D3",
    primary: "#FF7A5C",
    primaryForeground: "#1E1027",
    ring: "#FF7A5C",
    secondary: "#34204A",
    secondaryForeground: "#FFF1E8",
  },
  favicon: "/brands/bloom.svg",
  fonts: {
    accent: `"Bricolage Grotesque Variable", ${sans}`,
    body: `"Bricolage Grotesque Variable", ${sans}`,
    display: `"Bricolage Grotesque Variable", ${sans}`,
  },
  key: "bloom",
  light: {
    accent: "#C9B6FF",
    accentForeground: "#2B1638",
    background: "#FFF4EC",
    border: "#2B1638",
    card: "#FFFFFF",
    foreground: "#2B1638",
    highlight: "#FFC93C",
    highlightForeground: "#2B1638",
    muted: "#FCE9DE",
    mutedForeground: "#6D5878",
    primary: "#FF5A3C",
    primaryForeground: "#FFFFFF",
    ring: "#FF5A3C",
    secondary: "#F3E8FF",
    secondaryForeground: "#2B1638",
  },
  name: () => m.brand_bloom_name(),
  radius: "1.5rem",
  rationale: () => m.brand_bloom_rationale(),
  themeColor: "#FF5A3C",
};

const signal: Brand = {
  dark: {
    accent: "#5B68FF",
    accentForeground: "#0A0B12",
    background: "#0A0B12",
    border: "#F1F0EA",
    card: "#12131C",
    foreground: "#F1F0EA",
    highlight: "#FF6A3D",
    highlightForeground: "#0A0B12",
    muted: "#171822",
    mutedForeground: "#A5A5B2",
    primary: "#5B68FF",
    primaryForeground: "#0A0B12",
    ring: "#5B68FF",
    secondary: "#1A1B26",
    secondaryForeground: "#F1F0EA",
  },
  favicon: "/brands/signal.svg",
  fonts: {
    accent: `"JetBrains Mono Variable", ${mono}`,
    body: `"Inter Tight Variable", ${sans}`,
    display: `"Inter Tight Variable", ${sans}`,
  },
  key: "signal",
  light: {
    accent: "#2B3BFF",
    accentForeground: "#FFFFFF",
    background: "#F1F0EA",
    border: "#0B0B0B",
    card: "#FFFFFF",
    foreground: "#0B0B0B",
    highlight: "#FF4D1A",
    highlightForeground: "#0B0B0B",
    muted: "#E8E7E0",
    mutedForeground: "#57564F",
    primary: "#2B3BFF",
    primaryForeground: "#FFFFFF",
    ring: "#2B3BFF",
    secondary: "#E4E3DC",
    secondaryForeground: "#0B0B0B",
  },
  name: () => m.brand_signal_name(),
  radius: "0rem",
  rationale: () => m.brand_signal_rationale(),
  themeColor: "#2B3BFF",
};

export const brands = {
  atelier,
  bloom,
  plum,
  ringside,
  signal,
  studio,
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
