export const SUPPORTED_LOCALES = ["en-GB", "sv"] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = "en-GB";

/** A studio's content languages: what it writes its page in, and the main one. */
export type StudioLanguages = {
  defaultLocale: SupportedLocale;
  languages: ReadonlyArray<SupportedLocale>;
};

/**
 * Whether `languages` is a studio's valid set of content languages: one or
 * both supported locales, no repeats, with `defaultLocale` among them.
 */
export function isStudioLanguages(opts: StudioLanguages): boolean {
  return (
    opts.languages.length > 0 &&
    new Set(opts.languages).size === opts.languages.length &&
    opts.languages.includes(opts.defaultLocale)
  );
}

/**
 * The language a studio's page (and its booking links and calendar files)
 * is shown in: `wanted` when the studio writes in it, else its default.
 */
export function studioLocale(opts: {
  studio: StudioLanguages;
  wanted: SupportedLocale | null;
}): SupportedLocale {
  const wanted = opts.wanted;
  return wanted !== null && opts.studio.languages.includes(wanted)
    ? wanted
    : opts.studio.defaultLocale;
}

/**
 * Resolve a browser language tag to an app locale. Swedish tags map to `sv`;
 * everything else, English included, falls back to British English.
 */
export function resolveSupportedLocale(locale: string | null | undefined): SupportedLocale {
  const normalized = locale?.replace("_", "-").toLowerCase() ?? "";
  if (normalized === "sv" || normalized.startsWith("sv-")) {
    return "sv";
  }
  return DEFAULT_LOCALE;
}
