/**
 * Trying a theme on a seeded demo or showcase studio (`publicStudio.showcase`):
 * `?theme=` and `?accent=` repaint that view of the page and save nothing.
 * The keys are checked against the closed lists, so a hand-edited link
 * falls back to the studio's own look, and a coach's own studio ignores
 * them altogether.
 */
import type { PublicStudio } from "@marvetta/backend/convex/publicDto";
import { DEMO_STUDIO_HANDLE } from "@marvetta/backend/src/seedStudios/demoStudio";
import { ACCENT_KEYS, THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import { z } from "zod";

import { lenient } from "@/lib/search-params";
import { studioPagePath } from "@/lib/site";

/** The search params a studio page keeps while the visitor browses it. */
export const THEME_PREVIEW_PARAMS = ["theme", "accent"] as const;

/** `?theme=` and `?accent=` on a studio page; an unknown key reads as none. */
export const themePreviewSearchSchema = z.object({
  accent: lenient(z.enum(ACCENT_KEYS)),
  theme: lenient(z.enum(THEME_KEYS)),
});

export type ThemePreviewSearch = z.output<typeof themePreviewSearchSchema>;

/** A page's theme and accent, as `<body>` wears them. */
export type StudioLook = { accent: AccentKey; theme: ThemeKey };

/** The look a request asked to try, as the loader's deps (null for none). */
export type LookOverride = { accent: AccentKey | null; theme: ThemeKey | null };

export function lookOverride(search: ThemePreviewSearch): LookOverride {
  return { accent: search.accent ?? null, theme: search.theme ?? null };
}

/**
 * The look a studio page renders in: the studio's own, with the override's
 * keys on top for a showcase studio. A real studio always wears its own.
 */
export function studioLook(opts: {
  override: LookOverride;
  studio: Pick<PublicStudio, "accent" | "showcase" | "theme">;
}): StudioLook {
  const own: StudioLook = { accent: opts.studio.accent, theme: opts.studio.theme };
  if (!opts.studio.showcase) {
    return own;
  }
  return {
    accent: opts.override.accent ?? own.accent,
    theme: opts.override.theme ?? own.theme,
  };
}

/** The demo studio in a theme and accent, for the marketing site's theme gallery. */
export function demoStudioHref(look: StudioLook): string {
  // Theme first, as people read it; both are keys from closed lists, safe in a URL.
  return `${studioPagePath(DEMO_STUDIO_HANDLE)}?theme=${look.theme}&accent=${look.accent}`;
}
