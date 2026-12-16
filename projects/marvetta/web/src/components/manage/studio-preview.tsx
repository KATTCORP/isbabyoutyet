import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";

import { m } from "@/paraglide/messages";

/**
 * A miniature of the studio's public page, drawn with the page's own theme
 * classes and variables (`studio-site.css`): the hero band in the theme's
 * colours and display type, and a session card with its booking button.
 * Used on the overview, during onboarding and live in the look picker.
 */
export function StudioPreviewCard(props: {
  accent: AccentKey;
  name: string;
  tagline: string;
  theme: ThemeKey;
}) {
  return (
    <div
      aria-label={m.preview_label()}
      className="overflow-hidden rounded-xl border border-border/70 shadow-sm transition-colors duration-300"
      data-accent={props.accent}
      data-studio-theme={props.theme}
      role="img"
    >
      <div className="flex flex-col gap-1.5 bg-site-hero px-5 pt-5 pb-5 text-site-hero-ink transition-colors duration-300">
        <span className="site-label text-[0.6rem] opacity-70">{m.preview_eyebrow()}</span>
        <span className="site-display text-[1.6rem]">{props.name}</span>
        {props.tagline ? <span className="text-sm opacity-75">{props.tagline}</span> : null}
      </div>
      <div className="bg-site-bg p-4">
        <div className="site-card flex items-center justify-between gap-3 px-3.5 py-3 [--site-shadow:none]">
          <span className="flex flex-col">
            <span className="text-[0.8rem] font-semibold">{m.preview_session_title()}</span>
            <span className="text-[0.7rem] text-site-muted">{m.preview_session_time()}</span>
          </span>
          <span className="site-button min-h-0 px-3 py-1.5 text-[0.72rem] [box-shadow:none]">
            {m.preview_book()}
          </span>
        </div>
      </div>
    </div>
  );
}
