import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

function isLocale(value: string): value is Locale {
  return locales.some((locale) => locale === value);
}

/**
 * Maps a BCP 47 language tag onto an app locale by its language subtag, so
 * every English region (`en-US`, `en-GB`, …) resolves to `en`.
 */
export function mapLanguageTag(tag: string): Locale | null {
  const language = tag.trim().toLowerCase().split("-")[0] ?? "";
  return isLocale(language) ? language : null;
}

/** Parse an Accept-Language header, honoring q-values (highest first). */
export function mapAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) {
    return null;
  }

  const preferences = header
    .split(",")
    .map((part) => {
      const [tagPart, ...params] = part.trim().split(";");
      const tag = tagPart?.trim() ?? "";
      let quality = 1;
      for (const param of params) {
        const [key, value] = param.trim().split("=");
        if (key === "q" && value) {
          const parsed = Number.parseFloat(value);
          if (Number.isFinite(parsed)) {
            quality = parsed;
          }
        }
      }
      return { quality, tag };
    })
    .filter((preference) => preference.tag.length > 0)
    .toSorted((a, b) => b.quality - a.quality);

  for (const preference of preferences) {
    const locale = mapLanguageTag(preference.tag);
    if (locale) {
      return locale;
    }
  }
  return null;
}
