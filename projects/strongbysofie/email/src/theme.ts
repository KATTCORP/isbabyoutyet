/**
 * The site's Noir look (`web/src/components/designs/noir/noir.css`) as values
 * every email client understands: hex colours, font stacks that fall back to
 * what the reader has, and nothing that needs a stylesheet to read right.
 *
 * Dark mode: every text colour sits on a background set right beside it, so
 * a client that inverts colours inverts both together and nothing vanishes.
 */
type EmailTheme = Record<
  | "ash"
  | "black"
  | "blush"
  | "bodyFont"
  | "bone"
  | "cream"
  | "displayFont"
  | "ink"
  | "inkSoft"
  | "line"
  | "paper"
  | "white",
  string
>;

export const emailTheme = {
  ash: "#b9ada5",
  black: "#0d0b0a",
  blush: "#ecd2c2",
  bone: "#f4ece5",
  cream: "#f6eee7",
  ink: "#14110f",
  inkSoft: "#594f49",
  line: "#d9cbc0",
  paper: "#fffaf5",
  white: "#ffffff",
  /** Body text; Jost where it loads, the reader's own sans otherwise. */
  bodyFont:
    "Jost, 'Avenir Next', Avenir, 'Segoe UI', -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif",
  /** Condensed bold headings; narrow system faces when Barlow Condensed can't load. */
  displayFont:
    "'Barlow Condensed', 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Helvetica, Arial, sans-serif",
} as const satisfies EmailTheme;

/** The widest the message gets: the classic 600 px, which every client lays out. */
export const EMAIL_WIDTH = 600;

/** The logo's size as shown; the file is twice that for sharp screens. */
export const LOGO_SIZE = { height: 75, width: 240 } as const satisfies Record<
  "height" | "width",
  number
>;

/**
 * The site's own fonts, served from `web/public/email/fonts/`, for the
 * clients that load web fonts (Apple Mail, iOS, Thunderbird, …). The others
 * skip this and use the fallbacks in {@link emailTheme}.
 */
export function fontFaces(siteUrl: string) {
  const faces = [
    ["Jost", 400, "jost-latin-400-normal"],
    ["Jost", 500, "jost-latin-500-normal"],
    ["Jost", 600, "jost-latin-600-normal"],
    ["Barlow Condensed", 700, "barlow-condensed-latin-700-normal"],
  ] as const;
  return faces
    .map(
      ([family, weight, file]) =>
        `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(${assetUrl(siteUrl, `fonts/${file}.woff2`)}) format('woff2');}`,
    )
    .join("\n");
}

/** A file under `web/public/email/`, by absolute URL on `siteUrl`. */
export function assetUrl(siteUrl: string, path: string) {
  return `${siteUrl.replace(/\/$/, "")}/email/${path}`;
}
