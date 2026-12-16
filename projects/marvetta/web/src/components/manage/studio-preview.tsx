import { cn } from "cn";

import { m } from "@/paraglide/messages";

/**
 * A miniature of the studio's public page in its theme and accent: the
 * name as the page sets it, the tagline, and a session card with the
 * booking button. Used on the overview and live in the look picker.
 */
export function StudioPreviewCard(props: {
  /** An `ACCENT_KEYS` key (the API types it as a string). */
  accent: string;
  name: string;
  tagline: string;
  /** A `THEME_KEYS` key. */
  theme: string;
}) {
  return (
    <div
      aria-label={m.preview_label()}
      className="overflow-hidden rounded-xl border border-border/70 shadow-sm transition-colors duration-300"
      data-accent={props.accent}
      data-studio-theme={props.theme}
      role="img"
    >
      <div className="relative flex flex-col gap-1.5 px-5 pt-6 pb-5">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-(--studio-accent) transition-colors duration-300"
        />
        <span className="text-[0.62rem] font-semibold tracking-[0.18em] text-(--preview-muted) uppercase">
          {m.preview_eyebrow()}
        </span>
        <span className="preview-heading text-[1.45rem] leading-tight">{props.name}</span>
        {props.tagline ? (
          <span className="text-sm text-(--preview-muted)">{props.tagline}</span>
        ) : null}
      </div>
      <div className="px-5 pb-5">
        <div
          className={cn(
            "flex items-center justify-between gap-3 border border-current/10 px-3.5 py-2.5",
            "rounded-(--preview-radius)",
          )}
        >
          <span className="flex flex-col">
            <span className="text-[0.8rem] font-semibold">{m.preview_session_title()}</span>
            <span className="text-[0.7rem] text-(--preview-muted)">{m.preview_session_time()}</span>
          </span>
          <span className="rounded-(--preview-radius) bg-(--studio-accent) px-3 py-1.5 text-[0.72rem] font-semibold text-(--studio-accent-contrast) transition-colors duration-300">
            {m.preview_book()}
          </span>
        </div>
      </div>
    </div>
  );
}
