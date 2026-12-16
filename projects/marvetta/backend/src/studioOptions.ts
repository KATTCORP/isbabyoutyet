/**
 * Closed lists a studio picks from. The web app owns how each key looks;
 * the backend stores keys, never raw colours, so a theme can improve later
 * without breaking anyone's page.
 */

/**
 * Designed page themes, each a bold look with its own motif (sunrise mat,
 * chalkboard, fight bill, risograph zine, pool lanes, botanical press, stage
 * lights). The web app turns a key into tokens and CSS.
 */
export const THEME_KEYS = [
  "sunrise",
  "chalkboard",
  "fightnight",
  "riso",
  "pool",
  "botanical",
  "stage",
] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

/**
 * The theme keys before the bold themes (#535), still on rows written before
 * them.
 *
 * @todo Drop once `migrations:renameLegacyStudioThemes` has finished on
 * production, together with `storedThemeValidator`.
 */
export const LEGACY_THEME_KEYS = [
  "bold",
  "classic",
  "editorial",
  "midnight",
  "nordic",
  "soft",
] as const;
export type LegacyThemeKey = (typeof LEGACY_THEME_KEYS)[number];

/** Each stored theme key as a current one: a legacy key becomes the bold theme that replaced it. */
const CURRENT_THEME = {
  bold: "fightnight",
  botanical: "botanical",
  chalkboard: "chalkboard",
  classic: "sunrise",
  editorial: "riso",
  fightnight: "fightnight",
  midnight: "stage",
  nordic: "botanical",
  pool: "pool",
  riso: "riso",
  soft: "sunrise",
  stage: "stage",
  sunrise: "sunrise",
} as const satisfies Record<ThemeKey | LegacyThemeKey, ThemeKey>;

/** A stored theme as a current key. */
export function currentTheme(theme: ThemeKey | LegacyThemeKey): ThemeKey {
  return CURRENT_THEME[theme];
}

/** A new studio's theme: warm and friendly, and it suits most coaches. */
export const DEFAULT_THEME: ThemeKey = "sunrise";

/** Accent swatches every theme supports. */
export const ACCENT_KEYS = [
  "clay",
  "coral",
  "rose",
  "plum",
  "ocean",
  "teal",
  "forest",
  "ochre",
  "ink",
] as const;
export type AccentKey = (typeof ACCENT_KEYS)[number];

/**
 * What a studio can price in: the Nordics, the euro and the other
 * currencies a European coach is likely to charge in. Every one has two
 * minor units (öre, cents, pence, rappen, grosze), which is how prices are
 * stored. Changing a studio's currency doesn't convert anything: prices
 * stay the same numbers, and every order keeps the currency it was paid in.
 */
export const CURRENCIES = ["SEK", "NOK", "DKK", "EUR", "GBP", "USD", "CHF", "PLN"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const OFFERING_LEVELS = ["allLevels", "beginner", "intermediate", "advanced"] as const;
export type OfferingLevel = (typeof OFFERING_LEVELS)[number];

/** Platform fee for a new studio, in basis points (100 = 1 %). */
export const DEFAULT_FEE_BASIS_POINTS = 300;

export const DEFAULT_CANCELLATION_WINDOW_HOURS = 24;

/** How far ahead weekly classes are expanded into dated sessions. */
export const SCHEDULE_HORIZON_WEEKS = 12;
