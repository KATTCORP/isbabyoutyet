import { Link } from "@tanstack/react-router";
import type { ActiveOptions } from "@tanstack/react-router";
import { ACCENT_KEYS, THEME_KEYS } from "@marvetta/backend/src/studioOptions";
import { cn } from "cn";
import { CheckIcon, PaletteIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { useId } from "react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@workspace/ui/components/drawer";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover";
import type { ComponentType, ReactNode } from "react";

import { MotifArt } from "@/components/site/site-motifs";
import { studioThemeAttributes, themeTokens } from "@/lib/studio-theme";
import { ACCENT_NAMES, THEME_NAMES } from "@/lib/theme-labels";
import type { StudioLook } from "@/lib/theme-preview";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type SwitcherProps = {
  locale: Locale;
  /** The look the page renders in now (with any `?theme=` / `?accent=`). */
  look: StudioLook;
  /** The studio's own look, which "reset" goes back to. */
  own: StudioLook;
  /** Lifted above the phone's "Book" bar, when the page shows one. */
  raised: boolean;
  studioName: string;
};

const PILL_CLASS =
  "inline-flex min-h-11 items-center gap-2 rounded-full border border-mk-line bg-mk-paper-raised py-1.5 pr-2 pl-3.5 text-sm font-semibold text-mk-ink shadow-mk-soft transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum";

/**
 * "Try a theme", floating in a corner of a seeded demo or showcase studio's
 * pages: a pill that opens a panel of the seven themes and the accent
 * swatches. Each pick is a link that sets `?theme=` / `?accent=` on the
 * page being viewed, so a look can be shared and back and forward step
 * through the tries; nothing is saved. In Marvetta's own brand
 * (`data-marketing`), so it sits apart from whichever theme is showing; a
 * popover beside the pill from `sm` up, a sheet from the bottom on phones,
 * and never printed.
 *
 * @internal
 */
export function ThemeSwitcherView(props: SwitcherProps) {
  const locale = props.locale;
  const trigger = (
    <>
      <PaletteIcon aria-hidden="true" className="size-4 text-mk-plum" />
      {m.site_try_theme_open({}, { locale })}
      <span className="rounded-full bg-mk-plum-soft px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-mk-plum-ink uppercase">
        {m.site_try_theme_badge({}, { locale })}
      </span>
    </>
  );
  const label = m.site_try_theme_open_label({}, { locale });
  return (
    <div
      className={cn(
        "fixed right-4 z-40 print:hidden md:right-6 md:bottom-6",
        props.raised ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]" : "bottom-4",
      )}
    >
      <div className="hidden sm:block">
        <Popover>
          <PopoverTrigger aria-label={label} className={PILL_CLASS} data-marketing="">
            {trigger}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="max-h-[calc(100dvh-6rem)] w-[25rem] gap-0 overflow-y-auto rounded-mk-lg bg-mk-paper-raised p-5 font-mk-body text-mk-ink ring-mk-line"
            data-marketing=""
            side="top"
            sideOffset={10}
          >
            <SwitcherPanel {...props} description={PopoverDescription} title={PopoverTitle} />
          </PopoverContent>
        </Popover>
      </div>
      <div className="sm:hidden">
        <Drawer modal={false}>
          <DrawerTrigger aria-label={label} className={PILL_CLASS} data-marketing="">
            {trigger}
          </DrawerTrigger>
          <DrawerContent className="bg-mk-paper-raised font-mk-body text-mk-ink" data-marketing="">
            <div className="overflow-y-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <div className="relative">
                <DrawerClose
                  aria-label={m.site_try_theme_close({}, { locale })}
                  className="absolute -top-1 right-0 rounded-full p-2 text-mk-ink-muted hover:text-mk-ink"
                >
                  <XIcon aria-hidden="true" className="size-4" />
                </DrawerClose>
                <SwitcherPanel {...props} description={DrawerDescription} title={DrawerTitle} />
              </div>
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}

/**
 * A pick counts as the current page only on exactly its URL: a link that
 * drops a param (back to the studio's own theme) would otherwise match every
 * URL that has it, since the router's match is partial by default.
 */
const EXACT: ActiveOptions = { exact: true };

type TextSlot = ComponentType<{ children: ReactNode; className: string }>;

/** The panel inside the popover or the sheet: themes, accents, reset. */
function SwitcherPanel(
  props: Omit<SwitcherProps, "raised"> & { description: TextSlot; title: TextSlot },
) {
  const locale = props.locale;
  const themesId = useId();
  const accentsId = useId();
  const Title = props.title;
  const Description = props.description;
  const tried = props.look.theme !== props.own.theme || props.look.accent !== props.own.accent;
  return (
    <div className="flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col gap-1 pr-8 sm:pr-0">
        <span className="text-[0.7rem] font-bold tracking-[0.14em] text-mk-plum-ink uppercase">
          {m.site_try_theme_eyebrow({}, { locale })}
        </span>
        <Title className="mk-display text-xl leading-tight font-semibold text-mk-ink">
          {m.site_try_theme_title({}, { locale })}
        </Title>
        <Description className="text-sm leading-snug text-mk-ink-muted">
          {m.site_try_theme_body({}, { locale })}
        </Description>
      </div>

      <section aria-labelledby={themesId} className="flex flex-col gap-2">
        <h3 className="text-xs font-bold tracking-wider text-mk-ink-muted uppercase" id={themesId}>
          {m.site_try_theme_themes({}, { locale })}
        </h3>
        {/* A strip that scrolls sideways in the phone's sheet, so the page
            stays in view above it; a grid in the popover. */}
        <ul className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0">
          {THEME_KEYS.map((theme) => {
            const current = props.look.theme === theme;
            return (
              <li className="w-36 shrink-0 snap-start sm:w-auto" key={theme}>
                <Link
                  activeOptions={EXACT}
                  aria-current={current ? "page" : undefined}
                  className="group flex flex-col overflow-hidden rounded-mk-sm border-2 border-mk-line bg-mk-paper text-left transition hover:border-mk-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum aria-[current]:border-mk-plum"
                  resetScroll={false}
                  // The studio's own theme drops the param: the URL stays clean.
                  search={(previous) => ({
                    ...previous,
                    theme: theme === props.own.theme ? undefined : theme,
                  })}
                  to="."
                >
                  <span
                    aria-hidden="true"
                    className="relative flex h-14 items-end overflow-hidden bg-site-hero px-2.5 pb-1.5 text-site-hero-ink"
                    {...studioThemeAttributes({ accent: props.look.accent, theme })}
                  >
                    <MotifArt motif={themeTokens(theme).motif} />
                    <span className="site-display relative truncate text-[0.95rem]">
                      {props.studioName}
                    </span>
                  </span>
                  <span className="flex min-h-8 items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold">
                    <span className="min-w-0 flex-1 truncate">
                      {THEME_NAMES[theme]({}, { locale })}
                    </span>
                    {props.own.theme === theme ? (
                      <span className="shrink-0 rounded-full bg-mk-paper-sunken px-1.5 py-0.5 text-[0.6rem] font-bold text-mk-ink-muted">
                        {m.site_try_theme_own({}, { locale })}
                      </span>
                    ) : null}
                    {current ? (
                      <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-mk-plum" />
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby={accentsId} className="flex flex-col gap-2">
        <h3 className="text-xs font-bold tracking-wider text-mk-ink-muted uppercase" id={accentsId}>
          {m.site_try_theme_accents({}, { locale })}
        </h3>
        <ul className="-mx-5 flex gap-1 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:gap-2 sm:overflow-visible sm:px-0">
          {ACCENT_KEYS.map((accent) => {
            const current = props.look.accent === accent;
            const name = ACCENT_NAMES[accent]({}, { locale });
            return (
              <li className="shrink-0" key={accent}>
                <Link
                  activeOptions={EXACT}
                  aria-current={current ? "page" : undefined}
                  aria-label={name}
                  className="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum"
                  data-accent={accent}
                  resetScroll={false}
                  search={(previous) => ({
                    ...previous,
                    accent: accent === props.own.accent ? undefined : accent,
                  })}
                  title={name}
                  to="."
                >
                  <span
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full bg-studio text-studio-contrast ring-offset-2 ring-offset-mk-paper-raised transition",
                      current ? "ring-2 ring-mk-ink" : "hover:scale-110",
                    )}
                  >
                    {current ? <CheckIcon aria-hidden="true" className="size-4" /> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <Link
        activeOptions={EXACT}
        className="inline-flex items-center gap-2 self-start rounded-full border border-mk-line px-3.5 py-2 text-sm font-semibold text-mk-ink transition hover:bg-mk-paper-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-plum aria-disabled:pointer-events-none aria-disabled:opacity-50"
        disabled={!tried}
        resetScroll={false}
        search={(previous) => ({ ...previous, accent: undefined, theme: undefined })}
        to="."
      >
        <RotateCcwIcon aria-hidden="true" className="size-3.5" />
        {m.site_try_theme_reset({}, { locale })}
      </Link>
    </div>
  );
}
