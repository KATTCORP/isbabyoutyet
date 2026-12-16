export const SUPPORTED_LOCALES = ["en-GB", "sv"] as const;

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = "en-GB";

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
