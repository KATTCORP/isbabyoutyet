import type { Locale } from "@/paraglide/runtime";

/**
 * Maps a BCP 47 language tag onto an app locale: any English tag resolves to
 * British English and any Swedish tag to Swedish.
 */
export function mapLanguageTag(tag: string): Locale | null {
  const language = tag.trim().toLowerCase().split("-")[0];
  switch (language) {
    case "en":
      return "en-GB";
    case "sv":
      return "sv";
    default:
      return null;
  }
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
