/** The site's languages, as the web app's Paraglide project names them. */
export const SUPPORTED_LOCALES = ["sv", "en"] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = "sv";

/**
 * Resolve a browser language tag to an app locale, like the web app's
 * Paraglide does (its `preferredLanguage` strategy): English tags map to
 * `en`; everything else, Swedish included, falls back to Swedish.
 */
export function resolveSupportedLocale(locale: string | null | undefined): SupportedLocale {
  const normalized = locale?.replace("_", "-").toLowerCase() ?? "";
  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }
  return DEFAULT_LOCALE;
}
