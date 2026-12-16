/**
 * What the themes and accent swatches are called, for the look picker, the
 * marketing theme gallery and the demo's theme switcher. Each is a message
 * function, so a studio page can ask in its own language:
 * `THEME_NAMES.riso({}, { locale })`.
 */
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";

import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A message without inputs, in the app's language or the one asked for. */
type Label = (inputs: Record<string, never>, options: { locale: Locale }) => string;

export const THEME_NAMES = {
  botanical: m.theme_botanical,
  chalkboard: m.theme_chalkboard,
  fightnight: m.theme_fightnight,
  pool: m.theme_pool,
  riso: m.theme_riso,
  stage: m.theme_stage,
  sunrise: m.theme_sunrise,
} as const satisfies Record<ThemeKey, Label>;

export const THEME_DESCRIPTIONS = {
  botanical: m.theme_botanical_description,
  chalkboard: m.theme_chalkboard_description,
  fightnight: m.theme_fightnight_description,
  pool: m.theme_pool_description,
  riso: m.theme_riso_description,
  stage: m.theme_stage_description,
  sunrise: m.theme_sunrise_description,
} as const satisfies Record<ThemeKey, Label>;

export const ACCENT_NAMES = {
  clay: m.accent_clay,
  coral: m.accent_coral,
  forest: m.accent_forest,
  ink: m.accent_ink,
  ocean: m.accent_ocean,
  ochre: m.accent_ochre,
  plum: m.accent_plum,
  rose: m.accent_rose,
  teal: m.accent_teal,
} as const satisfies Record<AccentKey, Label>;
