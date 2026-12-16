import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import { cn } from "cn";

import { MotifArt } from "@/components/site/site-motifs";
import { studioThemeAttributes, themeTokens } from "@/lib/studio-theme";
import { m } from "@/paraglide/messages";

/**
 * A miniature of the studio's public page, drawn with the page's own theme
 * tokens, classes and motif art (`studio-site.css`): the hero band in the
 * theme's colours, display type and motif, and a session card with its
 * booking button. `compact` is the theme picker's tile; the full card is on
 * the overview, during onboarding and live beside the look picker.
 */
export function StudioPreviewCard(props: {
  accent: AccentKey;
  compact: boolean;
  name: string;
  tagline: string;
  theme: ThemeKey;
}) {
  const theme = studioThemeAttributes({ accent: props.accent, theme: props.theme });
  const compact = props.compact;
  return (
    <div
      aria-hidden={compact ? true : undefined}
      aria-label={compact ? undefined : m.preview_label()}
      className={cn(
        "overflow-hidden text-left transition-colors duration-300",
        compact ? "rounded-lg" : "rounded-xl border border-border/70 shadow-sm",
      )}
      role={compact ? undefined : "img"}
      {...theme}
    >
      <div
        className={cn(
          "relative flex flex-col overflow-hidden bg-site-hero text-site-hero-ink transition-colors duration-300",
          compact ? "h-24 justify-end gap-0.5 px-3 pb-3" : "gap-1.5 px-5 pt-6 pb-6",
        )}
      >
        <MotifArt motif={themeTokens(props.theme).motif} />
        <span
          className={cn(
            "site-label relative opacity-80",
            compact ? "text-[0.5rem]" : "text-[0.6rem]",
          )}
        >
          {m.preview_eyebrow()}
        </span>
        <span
          className={cn(
            "site-display relative truncate",
            compact ? "text-[1.15rem]" : "text-[1.6rem]",
          )}
        >
          {props.name}
        </span>
        {props.tagline && !compact ? (
          <span className="relative text-sm opacity-80">{props.tagline}</span>
        ) : null}
      </div>
      <div className={compact ? "p-2.5" : "p-4"}>
        <div
          className={cn(
            "site-card flex items-center justify-between gap-3 [--site-shadow:none]",
            compact ? "px-2.5 py-2" : "px-3.5 py-3",
          )}
        >
          <span className="flex min-w-0 flex-col">
            <span
              className={cn("truncate font-semibold", compact ? "text-[0.7rem]" : "text-[0.8rem]")}
            >
              {m.preview_session_title()}
            </span>
            {compact ? null : (
              <span className="text-[0.7rem] text-site-muted">{m.preview_session_time()}</span>
            )}
          </span>
          <span
            className={cn(
              "site-button min-h-0 [box-shadow:none]",
              compact ? "px-2.5 py-1 text-[0.62rem]" : "px-3 py-1.5 text-[0.72rem]",
            )}
          >
            {m.preview_book()}
          </span>
        </div>
      </div>
    </div>
  );
}
