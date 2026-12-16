/**
 * Product shots: the real components (the studio page, the booking step,
 * the coach's dashboard, schedule, clients, the booking link) rendered
 * with the fixture studio in `src/content/showcase.ts`, inside device
 * frames. When the product changes, the marketing site changes with it.
 */
import { slugifyHandle } from "@marvetta/backend/src/handles";
import type { AccentKey, ThemeKey } from "@marvetta/backend/src/studioOptions";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ClientsView } from "@/components/manage/clients/clients-view";
import { DashboardView } from "@/components/manage/dashboard-view";
import { WeekView } from "@/components/manage/schedule/schedule-view";
import { SessionRow as ManageSessionRow } from "@/components/manage/session-row";
import { Panel } from "@/components/manage/ui";
import { BrowserFrame, PhoneFrame } from "@/components/marketing/device-frame";
import { BookingStepPreview } from "@/components/site/booking-dialog";
import { BookingLinkView } from "@/components/site/booking-view";
import { StudioHero } from "@/components/site/site-hero";
import { OfferingCard, SessionCard } from "@/components/site/site-ui";
import {
  DEMO_NEXT,
  DEMO_OFFERINGS,
  DEMO_PUBLIC_STUDIO,
  KRAFT_BEGINNERS_OFFERING,
  KRAFT_BOOKABLE,
  KRAFT_CLIENTS,
  KRAFT_COURSE_BOOKING,
  KRAFT_FULL,
  KRAFT_NEW_CLIENTS,
  KRAFT_OFFERINGS,
  KRAFT_SESSION_ROWS,
  KRAFT_SETTINGS,
  KRAFT_STATS,
  KRAFT_STUDIO,
  KRAFT_STUDIO_ID,
  KRAFT_UPCOMING,
  KRAFT_UPCOMING_DAYS,
  KRAFT_WEEK,
  KRAFT_WEEK_MONDAY,
  SHOWCASE_NOW,
  SHOWCASE_TODAY,
  THEME_SHOWCASE,
  themedStudio,
} from "@/content/showcase";
import type { ThemeShowcase } from "@/content/showcase";
import { studioPageAddress } from "@/lib/site";
import { studioThemeAttributes } from "@/lib/studio-theme";
import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

/** Shots never act: their handlers do nothing. */
function ignore() {}

/** The coach's app as the shots show it: the app's surface, in the studio's accent. */
function ManageSurface(props: { children: ReactNode; className: string }) {
  return (
    <div className={cn("manage-surface text-foreground", props.className)} data-accent="clay">
      {props.children}
    </div>
  );
}

/** A themed studio page surface (the page's own variables and classes). */
function StudioSurface(props: {
  accent: AccentKey;
  children: ReactNode;
  className: string;
  theme: ThemeKey;
}) {
  return (
    <div
      className={cn(
        "bg-site-bg font-[family-name:var(--site-font-body)] text-site-ink",
        props.className,
      )}
      {...studioThemeAttributes({ accent: props.accent, theme: props.theme })}
    >
      {props.children}
    </div>
  );
}

/** Kraft Muay Thai's public page: the bold hero and this week's sessions. */
export function StudioPageShot(props: { className: string; locale: Locale }) {
  const locale = props.locale;
  return (
    <BrowserFrame
      address={studioPageAddress(KRAFT_STUDIO.slug)}
      canvasClassName="[--mk-zoom:0.5] lg:[--mk-zoom:0.56]"
      className={props.className}
      label={m.mk_shot_studio_page({ studio: KRAFT_STUDIO.name })}
    >
      <StudioSurface accent={KRAFT_STUDIO.accent} className="pb-10" theme={KRAFT_STUDIO.theme}>
        <StudioHero
          locale={locale}
          next={KRAFT_BOOKABLE}
          offerings={KRAFT_OFFERINGS}
          studio={KRAFT_STUDIO}
          today={SHOWCASE_TODAY}
        />
        <div className="mx-auto grid max-w-6xl gap-4 px-5 pt-10 sm:px-8 md:grid-cols-3">
          {KRAFT_UPCOMING.slice(0, 3).map((session) => (
            <SessionCard
              key={session._id}
              locale={locale}
              session={session}
              studio={KRAFT_STUDIO}
              today={SHOWCASE_TODAY}
              viewerTimeZone={null}
            />
          ))}
        </div>
      </StudioSurface>
    </BrowserFrame>
  );
}

/** The booking step on a phone: name, email, one button. */
export function BookingShot(props: { className: string; locale: Locale }) {
  return (
    <PhoneFrame
      className={props.className}
      label={m.mk_shot_booking({ studio: KRAFT_STUDIO.name })}
    >
      <StudioSurface accent={KRAFT_STUDIO.accent} className="h-full" theme={KRAFT_STUDIO.theme}>
        <BookingStepPreview
          locale={props.locale}
          offering={KRAFT_BEGINNERS_OFFERING}
          studio={KRAFT_STUDIO}
          target={{ kind: "session", session: KRAFT_BOOKABLE }}
        />
      </StudioSurface>
    </PhoneFrame>
  );
}

/** Thursday's class in the studio's theme: full, with people on the waiting list. */
export function FullSessionShot(props: { className: string; locale: Locale }) {
  return (
    <div aria-label={m.mk_shot_full_session()} className={cn("w-72", props.className)} role="img">
      <StudioSurface
        accent={KRAFT_STUDIO.accent}
        className="rounded-[var(--site-radius)] bg-transparent"
        theme={KRAFT_STUDIO.theme}
      >
        <div aria-hidden="true" inert>
          <SessionCard
            locale={props.locale}
            session={KRAFT_FULL}
            studio={KRAFT_STUDIO}
            today={SHOWCASE_TODAY}
            viewerTimeZone={null}
          />
        </div>
      </StudioSurface>
    </div>
  );
}

/** The studio's next classes on a phone: the step before booking. */
export function SessionsPhoneShot(props: { className: string; locale: Locale }) {
  return (
    <PhoneFrame
      className={props.className}
      label={m.mk_shot_sessions_phone({ studio: KRAFT_STUDIO.name })}
    >
      <StudioSurface
        accent={KRAFT_STUDIO.accent}
        className="flex min-h-full flex-col gap-4 p-4"
        theme={KRAFT_STUDIO.theme}
      >
        {KRAFT_UPCOMING.map((session) => (
          <SessionCard
            key={session._id}
            locale={props.locale}
            session={session}
            studio={KRAFT_STUDIO}
            today={SHOWCASE_TODAY}
            viewerTimeZone={null}
          />
        ))}
      </StudioSurface>
    </PhoneFrame>
  );
}

/** The coach's overview: today, numbers, what's coming, queues, new clients. */
export function DashboardShot(props: { className: string }) {
  return (
    <BrowserFrame
      address={m.mk_shot_app_address()}
      canvasClassName="[--mk-zoom:0.55]"
      className={props.className}
      label={m.mk_shot_dashboard()}
    >
      <ManageSurface className="p-4 sm:p-8">
        <DashboardView
          coachName={m.mk_shot_coach_name()}
          newClients={KRAFT_NEW_CLIENTS}
          now={SHOWCASE_NOW}
          onResumeBooking={ignore}
          resuming={false}
          settings={KRAFT_SETTINGS}
          stats={KRAFT_STATS}
          upcoming={KRAFT_UPCOMING_DAYS}
        />
      </ManageSurface>
    </BrowserFrame>
  );
}

/** The week grid: every session, how full, who's queueing. */
export function ScheduleShot(props: { className: string }) {
  return (
    <BrowserFrame
      address={m.mk_shot_app_address()}
      canvasClassName="[--mk-zoom:0.5]"
      className={props.className}
      label={m.mk_shot_schedule()}
    >
      <ManageSurface className="p-4 sm:p-8">
        <WeekView
          days={KRAFT_WEEK}
          search={{ view: "week", week: KRAFT_WEEK_MONDAY }}
          studioId={KRAFT_STUDIO_ID}
          today={SHOWCASE_TODAY}
          week={KRAFT_WEEK_MONDAY}
        />
      </ManageSurface>
    </BrowserFrame>
  );
}

/** The client list with lifetime value, bookings and last visit. */
export function ClientsShot(props: { className: string }) {
  return (
    <BrowserFrame
      address={m.mk_shot_app_address()}
      canvasClassName="[--mk-zoom:0.5]"
      className={props.className}
      label={m.mk_shot_clients()}
    >
      <ManageSurface className="p-4 sm:p-8">
        <ClientsView
          clients={KRAFT_CLIENTS}
          currency={KRAFT_STUDIO.currency}
          hasMore={false}
          loadingMore={false}
          now={SHOWCASE_NOW}
          onLoadMore={ignore}
          onQueryChange={ignore}
          onSortChange={ignore}
          query=""
          sort="value"
          studioId={KRAFT_STUDIO_ID}
        />
      </ManageSurface>
    </BrowserFrame>
  );
}

/** Sessions as the coach sees them: fill bars, full, and people waiting. */
export function SessionListShot(props: { className: string }) {
  return (
    <div aria-label={m.mk_shot_sessions()} className={props.className} role="img">
      <ManageSurface className="bg-transparent">
        <div aria-hidden="true" inert>
          <Panel action={null} className="shadow-mk-device" title={m.dashboard_coming_up()}>
            <div className="divide-y divide-border/60 pb-2">
              {KRAFT_SESSION_ROWS.map((row) => (
                <ManageSessionRow key={row.session._id} row={row} studioId={KRAFT_STUDIO_ID} />
              ))}
            </div>
          </Panel>
        </div>
      </ManageSurface>
    </div>
  );
}

/** The client's booking link for a course: every date, one calendar file. */
export function CalendarShot(props: { className: string; locale: Locale; scrolled: boolean }) {
  return (
    <PhoneFrame className={props.className} label={m.mk_shot_calendar()}>
      <StudioSurface
        accent={KRAFT_STUDIO.accent}
        className={cn("min-h-full", props.scrolled && "-mt-[22rem]")}
        theme={KRAFT_STUDIO.theme}
      >
        <BookingLinkView
          calendarHref="#"
          fresh={true}
          link={studioPageAddress(KRAFT_STUDIO.slug)}
          locale={props.locale}
          onCopyLink={ignore}
          view={KRAFT_COURSE_BOOKING}
          viewerTimeZone={null}
        >
          {null}
        </BookingLinkView>
      </StudioSurface>
    </PhoneFrame>
  );
}

/** The demo studio's page: its botanical hero and what it offers. */
export function DemoStudioShot(props: { className: string; locale: Locale }) {
  const locale = props.locale;
  return (
    <BrowserFrame
      address={studioPageAddress(DEMO_PUBLIC_STUDIO.slug)}
      canvasClassName="[--mk-zoom:0.5]"
      className={props.className}
      label={m.mk_shot_demo_page({ studio: DEMO_PUBLIC_STUDIO.name })}
    >
      <StudioSurface
        accent={DEMO_PUBLIC_STUDIO.accent}
        className="pb-10"
        theme={DEMO_PUBLIC_STUDIO.theme}
      >
        <StudioHero
          locale={locale}
          next={DEMO_NEXT}
          offerings={DEMO_OFFERINGS}
          studio={DEMO_PUBLIC_STUDIO}
          today={SHOWCASE_TODAY}
        />
        <div className="mx-auto grid max-w-6xl gap-4 px-5 pt-10 sm:px-8 md:grid-cols-3">
          {DEMO_OFFERINGS.slice(0, 3).map((offering) => (
            <OfferingCard
              key={offering._id}
              locale={locale}
              offering={offering}
              studio={DEMO_PUBLIC_STUDIO}
            />
          ))}
        </div>
      </StudioSurface>
    </BrowserFrame>
  );
}

/** One studio's hero in its theme, small. */
function ThemeFrame(props: { className: string; entry: ThemeShowcase; locale: Locale }) {
  const entry = props.entry;
  return (
    <BrowserFrame
      address={studioPageAddress(slugifyHandle(entry.name))}
      canvasClassName="[--mk-zoom:0.3]"
      className={cn("mk-fade", props.className)}
      label={m.mk_shot_theme({ studio: entry.name, theme: themeName(entry.theme) })}
    >
      <StudioSurface accent={entry.accent} className="min-h-[60rem]" theme={entry.theme}>
        <StudioHero
          locale={props.locale}
          next={KRAFT_BOOKABLE}
          offerings={KRAFT_OFFERINGS}
          studio={themedStudio(entry)}
          today={SHOWCASE_TODAY}
        />
      </StudioSurface>
    </BrowserFrame>
  );
}

/** A card of the theme gallery: the theme on a studio, its name and what it suits. */
function ThemeCard(props: { entry: ThemeShowcase; locale: Locale }) {
  const entry = props.entry;
  return (
    <li className="flex w-[82vw] max-w-sm shrink-0 snap-center flex-col gap-3 sm:w-auto sm:max-w-none">
      <ThemeFrame className="h-72 sm:h-64" entry={entry} locale={props.locale} />
      <span className="mk-display px-1 text-xl">{themeName(entry.theme)}</span>
      <span className="-mt-2 px-1 text-sm leading-snug text-mk-ink-muted">
        {themeBlurb(entry.theme)}
      </span>
    </li>
  );
}

const themeNames = {
  botanical: () => m.theme_botanical(),
  chalkboard: () => m.theme_chalkboard(),
  fightnight: () => m.theme_fightnight(),
  pool: () => m.theme_pool(),
  riso: () => m.theme_riso(),
  stage: () => m.theme_stage(),
  sunrise: () => m.theme_sunrise(),
} satisfies Record<ThemeKey, () => string>;

const themeBlurbs = {
  botanical: () => m.theme_botanical_description(),
  chalkboard: () => m.theme_chalkboard_description(),
  fightnight: () => m.theme_fightnight_description(),
  pool: () => m.theme_pool_description(),
  riso: () => m.theme_riso_description(),
  stage: () => m.theme_stage_description(),
  sunrise: () => m.theme_sunrise_description(),
} satisfies Record<ThemeKey, () => string>;

function themeName(theme: ThemeKey): string {
  return themeNames[theme]();
}

function themeBlurb(theme: ThemeKey): string {
  return themeBlurbs[theme]();
}

/**
 * The themes, each on a studio that might choose it: all of them with their
 * names (scrolling sideways on a phone), or the first `count` alone.
 */
export function ThemeGallery(props: { count: number; locale: Locale }) {
  const entries = THEME_SHOWCASE.slice(0, props.count);
  if (props.count < THEME_SHOWCASE.length) {
    return (
      <ul className="grid grid-cols-3 gap-4">
        {entries.map((entry, index) => (
          <li
            className={cn("col-span-3 sm:col-span-1", index > 0 && "hidden sm:block")}
            key={entry.theme}
          >
            <ThemeFrame className="h-56" entry={entry} locale={props.locale} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
      {entries.map((entry) => (
        <ThemeCard entry={entry} key={entry.theme} locale={props.locale} />
      ))}
    </ul>
  );
}

/** The same session card in English and in Swedish, side by side. */
export function BilingualShot(props: { className: string }) {
  return (
    <div
      aria-label={m.mk_shot_bilingual()}
      className={cn("grid gap-3 sm:grid-cols-2", props.className)}
      role="img"
    >
      {locales.map((locale) => (
        <StudioSurface
          accent={KRAFT_STUDIO.accent}
          className="bg-transparent"
          key={locale}
          theme={KRAFT_STUDIO.theme}
        >
          <div aria-hidden="true" inert lang={locale}>
            <SessionCard
              locale={locale}
              session={KRAFT_BOOKABLE}
              studio={KRAFT_STUDIO}
              today={SHOWCASE_TODAY}
              viewerTimeZone={null}
            />
          </div>
        </StudioSurface>
      ))}
    </div>
  );
}

/** A small "booked" toast that floats over the hero's shots. */
export function BookedToast(props: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-mk-line bg-mk-paper-raised px-4 py-3 shadow-mk-device",
        props.className,
      )}
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-mk-success text-white">
        <CheckIcon className="size-5" />
      </span>
      <span className="flex flex-col">
        <span className="text-sm font-semibold text-mk-ink">{m.mk_toast_title()}</span>
        <span className="text-xs text-mk-ink-muted">{m.mk_toast_body()}</span>
      </span>
    </div>
  );
}
