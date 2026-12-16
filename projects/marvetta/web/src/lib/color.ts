/**
 * Just enough colour maths for the studio themes: OKLCH swatches, mixing
 * them in OKLab (as CSS `color-mix(in oklab, …)` does), writing them as CSS,
 * and the WCAG contrast ratio between two of them. No DOM, no dependencies.
 */

/** An OKLCH colour: lightness 0–1, chroma, hue in degrees. */
export type Oklch = readonly [l: number, c: number, h: number];

type Oklab = readonly [l: number, a: number, b: number];

function toOklab(color: Oklch): Oklab {
  const radians = (color[2] * Math.PI) / 180;
  return [color[0], color[1] * Math.cos(radians), color[1] * Math.sin(radians)];
}

function fromOklab(lab: Oklab): Oklch {
  const chroma = Math.hypot(lab[1], lab[2]);
  const hue = (Math.atan2(lab[2], lab[1]) * 180) / Math.PI;
  return [lab[0], chroma, chroma < 1e-4 ? 0 : (hue + 360) % 360];
}

/** `color-mix(in oklab, from (1 - amount), to amount)`: `amount` of `to` in `from`. */
export function mixOklab(opts: { amount: number; from: Oklch; to: Oklch }): Oklch {
  const a = toOklab(opts.from);
  const b = toOklab(opts.to);
  const t = opts.amount;
  return fromOklab([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** The colour as a CSS `oklch()` value. */
export function cssOklch(color: Oklch): string {
  return `oklch(${round(color[0], 4)} ${round(color[1], 4)} ${round(color[2], 2)})`;
}

function clamp(value: number): number {
  return Math.min(Math.max(value, 0), 1);
}

/** Linear-light sRGB channels, clamped to the gamut the way a browser shows them. */
function linearRgb(color: Oklch): readonly [number, number, number] {
  const lab = toOklab(color);
  const l = (lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2]) ** 3;
  const m = (lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2]) ** 3;
  const s = (lab[0] - 0.0894841775 * lab[1] - 1.291485548 * lab[2]) ** 3;
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** WCAG relative luminance. */
function luminance(color: Oklch): number {
  const rgb = linearRgb(color);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

/**
 * WCAG contrast ratio, 1–21. AA asks 4.5 for body text and 3 for large text
 * and UI parts. The theme tests hold every theme to it.
 *
 * @internal
 */
export function contrastRatio(pair: readonly [Oklch, Oklch]): number {
  const a = luminance(pair[0]);
  const b = luminance(pair[1]);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
