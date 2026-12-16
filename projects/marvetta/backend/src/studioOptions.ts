/**
 * Closed lists a studio picks from. The web app owns how each key looks;
 * the backend stores keys, never raw colours, so a theme can improve later
 * without breaking anyone's page.
 */

/** Designed page styles (fonts, radius, surfaces). */
export const THEME_KEYS = ["classic", "editorial", "bold", "soft", "midnight", "nordic"] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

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
