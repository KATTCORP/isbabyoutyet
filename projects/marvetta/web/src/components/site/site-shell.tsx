import { Link } from "@tanstack/react-router";
import type { PublicStudio } from "@marvetta/backend/convex/publicDto";
import { cn } from "cn";
import { ArrowUpRightIcon, CalendarDaysIcon, InfoIcon, PauseCircleIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ThemeSwitcherView } from "@/components/site/theme-switcher";
import { siteUrl } from "@/lib/site";
import { studioThemeAttributes } from "@/lib/studio-theme";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Which part of the site a page is, for the header's current link. */
/** Which page is showing: the schedule and a booking link need no "Book" bar. */
export type SitePage = "booking" | "home" | "schedule" | "other";

const LANGUAGES = [
  { label: m.site_language_en, locale: "en-GB", short: m.site_language_en_short },
  { label: m.site_language_sv, locale: "sv", short: m.site_language_sv_short },
] as const satisfies ReadonlyArray<{ label: unknown; locale: Locale; short: unknown }>;

/**
 * The studio's own site around every public page: its name as a wordmark,
 * the schedule, a language switch (for a studio written in both languages), the booking state, a footer with how to
 * reach the studio, and on phones a "Book" bar that stays at the bottom.
 * Colours, type and shapes come from the theme on `<body>`. A seeded demo
 * studio (`studio.demo`) adds the floating "Try a theme" switcher.
 *
 * @internal
 */
export function StudioSiteView(props: {
  children: ReactNode;
  locale: Locale;
  /** The theme and accent the document was rendered with (also on `<body>`). */
  look: Pick<PublicStudio, "accent" | "theme">;
  onLocaleChange: (locale: Locale) => void;
  page: SitePage;
  studio: PublicStudio;
}) {
  const locale = props.locale;
  const studio = props.studio;
  const handle = studio.slug;
  const bookBar = props.page !== "schedule" && props.page !== "booking";
  return (
    <div className="flex min-h-dvh flex-col" {...studioThemeAttributes(props.look)} lang={locale}>
      <header className="site-header bg-site-header text-site-header-ink">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4 sm:px-8">
          <Link
            aria-label={m.site_home_link({ studio: studio.name }, { locale })}
            className="site-display min-w-0 truncate text-xl leading-none sm:text-2xl"
            params={{ handle }}
            to="/$handle"
          >
            {studio.name}
          </Link>
          <nav
            aria-label={m.site_nav_label({}, { locale })}
            className="ml-auto flex items-center gap-1 text-sm font-semibold sm:gap-2"
          >
            <Link
              aria-current={props.page === "schedule" ? "page" : undefined}
              className="hidden rounded-full px-3 py-2 opacity-80 transition-opacity hover:opacity-100 aria-[current=page]:opacity-100 aria-[current=page]:underline aria-[current=page]:underline-offset-8 sm:inline-flex"
              params={{ handle }}
              to="/$handle/schedule"
            >
              {m.site_nav_schedule({}, { locale })}
            </Link>
            {studio.languages.length > 1 ? (
              <div
                aria-label={m.site_language_label({}, { locale })}
                className="flex items-center rounded-full border border-current/20 p-0.5 text-xs"
                role="group"
              >
                {LANGUAGES.map((language) => (
                  <button
                    aria-label={language.label({}, { locale })}
                    aria-pressed={language.locale === locale}
                    className="rounded-full px-2.5 py-1 font-bold tracking-wide opacity-60 transition aria-pressed:bg-current/10 aria-pressed:opacity-100"
                    key={language.locale}
                    onClick={() => {
                      if (language.locale !== locale) {
                        props.onLocaleChange(language.locale);
                      }
                    }}
                    type="button"
                  >
                    {language.short({}, { locale })}
                  </button>
                ))}
              </div>
            ) : null}
            <Link
              className="site-button hidden min-h-10 px-4 py-2 text-sm md:inline-flex"
              params={{ handle }}
              to="/$handle/schedule"
            >
              {m.site_book_cta({}, { locale })}
            </Link>
          </nav>
        </div>
      </header>

      <BookingStateBanner locale={locale} studio={studio} />

      <main className="flex-1 pb-24 md:pb-0">{props.children}</main>

      <footer className="site-footer border-t border-site-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm sm:flex-row sm:items-end sm:justify-between sm:px-8">
          <div className="flex flex-col gap-1.5">
            <span className="site-display text-2xl">{studio.name}</span>
            {studio.location ? (
              <span className="text-site-muted">
                {[studio.location.street, studio.location.city].filter(Boolean).join(", ")}
              </span>
            ) : null}
          </div>
          <a
            className="inline-flex items-center gap-1 text-xs font-semibold text-site-muted transition-colors hover:text-site-ink"
            href={siteUrl}
          >
            {m.site_footer_powered({}, { locale })}
            <ArrowUpRightIcon aria-hidden="true" className="size-3" />
          </a>
        </div>
      </footer>

      {bookBar ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-site-line bg-site-bg/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          <Link className={cn("site-button w-full")} params={{ handle }} to="/$handle/schedule">
            <CalendarDaysIcon aria-hidden="true" className="size-4" />
            {m.site_book_cta({}, { locale })}
          </Link>
        </div>
      ) : null}

      {studio.demo ? (
        <ThemeSwitcherView
          locale={locale}
          look={props.look}
          own={{ accent: studio.accent, theme: studio.theme }}
          raised={bookBar}
          studioName={studio.name}
        />
      ) : null}
    </div>
  );
}

/** "Booking is paused" or "This is a demo studio", under the header. */
function BookingStateBanner(props: { locale: Locale; studio: PublicStudio }) {
  const locale = props.locale;
  if (props.studio.booking === "open" && !props.studio.demo) {
    return null;
  }
  // Paused wins: a demo studio is paused only while its nightly reset runs.
  const demo = props.studio.booking === "open";
  const Icon = demo ? InfoIcon : PauseCircleIcon;
  return (
    <div className="border-y border-site-line bg-site-accent-soft" role="status">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm sm:px-8">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-site-accent-ink" />
        <strong className="font-bold">
          {demo
            ? m.site_banner_demo_title({}, { locale })
            : m.site_banner_paused_title({}, { locale })}
        </strong>
        <span className="text-site-muted">
          {demo
            ? m.site_banner_demo_body({}, { locale })
            : m.site_banner_paused_body({ studio: props.studio.name }, { locale })}
        </span>
        {demo ? (
          <a
            className="font-semibold text-site-accent-ink underline underline-offset-4"
            href={siteUrl}
          >
            {m.site_banner_demo_link({}, { locale })}
          </a>
        ) : null}
      </div>
    </div>
  );
}
