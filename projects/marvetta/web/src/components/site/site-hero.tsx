/**
 * The top of a studio's home page, composed around the theme's motif: a sun
 * rising over a yoga mat (sunrise), a gym chalkboard (chalk), a stadium fight
 * bill (fightbill), a risograph zine cover (riso), a swimming pool (lanes), a
 * print shop's botanical run (linocut) and a dance hall at showtime
 * (marquee). All of them say the same things: the name, the tagline, where,
 * what's next, and the way to book.
 */
import { Link } from "@tanstack/react-router";
import type {
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import { cn } from "cn";
import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import type { ReactNode } from "react";

import { ChalkLine, Seal, Sprigs } from "@/components/site/site-motifs";
import { dayHeading, kindTitle } from "@/components/site/site-text";
import { formatTimeIn, localizedIn } from "@/lib/format";
import { groupOfferings, isoWeek } from "@/lib/studio-site";
import { themeTokens } from "@/lib/studio-theme";
import type { MotifKey } from "@/lib/studio-theme";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

export type HeroProps = {
  locale: Locale;
  next: PublicSession | null;
  offerings: ReadonlyArray<PublicOffering>;
  studio: PublicStudio;
  today: string;
};

/** The hero for the studio theme's motif. */
export function StudioHero(props: HeroProps) {
  const heroes = {
    chalk: ChalkHero,
    fightbill: FightbillHero,
    lanes: LanesHero,
    linocut: LinocutHero,
    marquee: MarqueeHero,
    riso: RisoHero,
    sunrise: SunriseHero,
  } satisfies Record<MotifKey, (props: HeroProps) => ReactNode>;
  const Hero = heroes[themeTokens(props.studio.theme).motif];
  return <Hero {...props} />;
}

function place(studio: PublicStudio): string | null {
  return studio.location?.city ?? null;
}

function Actions(props: { className: string; locale: Locale; studio: PublicStudio }) {
  const locale = props.locale;
  return (
    <div className={cn("flex flex-wrap items-center gap-3", props.className)}>
      <Link className="site-button" params={{ handle: props.studio.slug }} to="/$handle/schedule">
        {m.site_book_cta({}, { locale })}
        <ArrowRightIcon aria-hidden="true" className="size-4" />
      </Link>
      <a className="site-ghost" href="#offerings">
        {m.site_hero_offerings({}, { locale })}
      </a>
    </div>
  );
}

/** "Next up · Tomorrow 18:30 · Women's training", linking to its booking step. */
function NextUp(props: {
  className: string;
  label: string | null;
  locale: Locale;
  next: PublicSession | null;
  studio: PublicStudio;
  today: string;
}) {
  const next = props.next;
  if (!next) {
    return null;
  }
  const locale = props.locale;
  return (
    <Link
      className={cn("group flex items-center gap-4", props.className)}
      params={{ handle: props.studio.slug, offeringId: next.offeringId }}
      resetScroll={false}
      search={{ session: next._id }}
      to="/$handle/$offeringId/book"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="site-label opacity-80">
          {props.label ?? m.site_hero_next({}, { locale })}
        </span>
        <span className="truncate font-bold">{localizedIn(next.title, locale)}</span>
        <span className="site-numerals text-sm opacity-85">
          {dayHeading({ date: next.localDate, locale, today: props.today })}
          {" · "}
          {formatTimeIn({ at: next.startsAt, locale, timeZone: next.timeZone })}
        </span>
      </span>
      <ArrowRightIcon
        aria-hidden="true"
        className="ml-auto size-5 shrink-0 transition-transform group-hover:translate-x-1"
      />
    </Link>
  );
}

function Tagline(props: { className: string; locale: Locale; studio: PublicStudio }) {
  const tagline = localizedIn(props.studio.tagline, props.locale);
  return tagline ? (
    <p className={cn("text-lg leading-relaxed", props.className)}>{tagline}</p>
  ) : null;
}

/** The card the next session sits on, in the page's own ink. */
const NEXT_CARD = "site-card p-4 pr-5 text-site-ink";

/** Sunrise: a striped sun rising over a mat, a sticker, a note in a round hand. */
function SunriseHero(props: Omit<HeroProps, "offerings">) {
  const locale = props.locale;
  const city = place(props.studio);
  return (
    <section className="px-3 pt-2 sm:px-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-site-hero text-site-hero-ink">
        <div aria-hidden="true" className="site-sun" />
        <div aria-hidden="true" className="site-mat" />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 pt-12 pb-24 text-center sm:pt-20 sm:pb-32">
          {city ? (
            <span className="site-sticker">
              <MapPinIcon aria-hidden="true" className="size-3.5" />
              {city}
            </span>
          ) : null}
          <h1 className="site-display site-hero-title site-rise">{props.studio.name}</h1>
          <Tagline
            className="site-rise site-rise-2 max-w-xl text-xl text-site-hero-muted"
            locale={locale}
            studio={props.studio}
          />
          <Actions
            className="site-rise site-rise-3 justify-center"
            locale={locale}
            studio={props.studio}
          />
          <p className="site-note">{m.site_motif_sunrise_note({}, { locale })}</p>
          <NextUp
            className={cn(NEXT_CARD, "w-full max-w-sm -rotate-2 text-left")}
            label={null}
            locale={locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
          />
        </div>
      </div>
    </section>
  );
}

/** Chalk: the studio's name chalked on a board, and what's on it this week. */
function ChalkHero(props: HeroProps) {
  const locale = props.locale;
  const city = place(props.studio);
  const titles = props.offerings.slice(0, 5).map((offering) => localizedIn(offering.title, locale));
  return (
    <section className="relative overflow-hidden bg-site-hero text-site-hero-ink">
      <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pt-10 pb-16 sm:px-8 sm:pt-16 sm:pb-20 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-center">
        <div className="flex flex-col gap-6">
          {city ? <span className="site-label text-site-hero-muted">{city}</span> : null}
          <h1 className="site-display site-hero-title relative w-fit">
            {props.studio.name}
            <ChalkLine className="site-chalk-line absolute -bottom-[0.25em] left-0 h-[0.3em] w-full" />
          </h1>
          <Tagline
            className="site-rise site-rise-2 mt-2 max-w-xl text-xl text-site-hero-muted"
            locale={locale}
            studio={props.studio}
          />
          <Actions className="site-rise site-rise-3" locale={locale} studio={props.studio} />
        </div>
        <div className="site-chalk-box flex rotate-1 flex-col gap-4 p-6 sm:p-7">
          <span className="site-note text-site-accent-ink">
            {m.site_motif_chalk_board({}, { locale })}
          </span>
          {titles.length > 0 ? (
            <ul className="flex flex-col gap-2 text-lg">
              {titles.map((title, index) => (
                <li className="flex items-center gap-3" key={index}>
                  <span
                    aria-hidden="true"
                    className="size-4 shrink-0 rounded-[3px_6px_4px_7px] border-2 border-current/70"
                  />
                  {title}
                </li>
              ))}
            </ul>
          ) : null}
          <NextUp
            className="border-t-2 border-dashed border-current/30 pt-4"
            label={null}
            locale={locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
          />
        </div>
      </div>
    </section>
  );
}

/** Fight bill: the name in wood type over turning rays, a starburst, a marquee of what's on. */
function FightbillHero(props: HeroProps) {
  const locale = props.locale;
  const city = place(props.studio);
  const titles = props.offerings.map((offering) => localizedIn(offering.title, locale));
  return (
    <section className="relative overflow-hidden bg-site-hero text-site-hero-ink">
      <div aria-hidden="true" className="site-rays" />
      <div aria-hidden="true" className="site-halftone" />
      <div className="relative mx-auto max-w-6xl px-5 pt-8 pb-14 sm:px-8 sm:pt-12 sm:pb-20">
        <p className="site-label flex items-center gap-4 text-site-hero-muted">
          <span aria-hidden="true" className="h-0.5 flex-1 bg-current/50" />
          {city
            ? m.site_motif_fightbill_live({ city }, { locale })
            : m.site_motif_fightbill_weekly({}, { locale })}
          <span aria-hidden="true" className="h-0.5 flex-1 bg-current/50" />
        </p>
        <h1 className="site-display site-hero-title site-rise mt-6 max-w-5xl">
          {props.studio.name}
        </h1>
        <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_20rem] md:items-end">
          <div className="site-rise site-rise-2 flex flex-col gap-8">
            <Tagline
              className="max-w-xl text-xl text-site-hero-muted"
              locale={locale}
              studio={props.studio}
            />
            <Actions className="" locale={locale} studio={props.studio} />
          </div>
          <div className="relative">
            <span
              aria-hidden="true"
              className="site-starburst site-label absolute -top-14 -right-3 z-10 grid size-24 place-items-center bg-site-accent p-4 text-center text-[0.8rem] leading-tight text-site-on-accent sm:size-28"
            >
              {m.site_motif_fightbill_star({}, { locale })}
            </span>
            <NextUp
              className={cn(NEXT_CARD, "md:rotate-2")}
              label={null}
              locale={locale}
              next={props.next}
              studio={props.studio}
              today={props.today}
            />
          </div>
        </div>
      </div>
      {titles.length > 0 ? (
        <div className="site-marquee border-y-[3px] border-site-ink bg-site-accent py-3 text-site-on-accent">
          <div aria-hidden="true" className="site-marquee-track">
            {[0, 1].map((copy) => (
              <span className="flex shrink-0 items-center" key={copy}>
                {[...titles, ...titles].map((title, index) => (
                  <span className="site-display flex items-center text-2xl sm:text-3xl" key={index}>
                    <span className="px-5">{title}</span>
                    <span className="text-lg">{"✦"}</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** Riso: a zine cover, the name printed in two plates slightly out of register. */
function RisoHero(props: HeroProps) {
  const locale = props.locale;
  const city = place(props.studio);
  const kinds = groupOfferings(props.offerings).map((group) => kindTitle(group.kind, locale));
  return (
    <section className="site-torn relative overflow-hidden bg-site-hero pb-16 text-site-hero-ink sm:pb-20">
      <div
        aria-hidden="true"
        className="site-halftone-blob -top-28 -right-28 size-[26rem] sm:size-[34rem]"
      />
      <div className="relative mx-auto max-w-6xl px-5 pt-6 sm:px-8 sm:pt-10">
        <div className="site-label flex flex-wrap justify-between gap-x-6 gap-y-1 border-y-2 border-current py-2">
          <span>{m.site_motif_riso_issue({ number: isoWeek(props.today) }, { locale })}</span>
          {city ? <span>{city}</span> : null}
          <span className="hidden sm:inline">{kinds.join(" / ")}</span>
        </div>
        <h1 className="site-display site-hero-title mt-8 sm:mt-12">
          <span className="site-overprint">
            <span aria-hidden="true" className="site-overprint-plate">
              {props.studio.name}
            </span>
            <span className="site-overprint-key">{props.studio.name}</span>
          </span>
        </h1>
        <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_22rem] md:items-end">
          <div className="flex flex-col gap-7">
            <Tagline
              className="site-rise max-w-xl text-xl text-site-hero-muted"
              locale={locale}
              studio={props.studio}
            />
            <Actions className="site-rise site-rise-2" locale={locale} studio={props.studio} />
          </div>
          <div className="relative flex flex-col gap-4">
            <p className="site-note">{m.site_motif_riso_note({}, { locale })}</p>
            <NextUp
              className={cn(NEXT_CARD, "-rotate-1")}
              label={null}
              locale={locale}
              next={props.next}
              studio={props.studio}
              today={props.today}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Lanes: the name over shimmering water, lane ropes, the deck stencilled with the depth. */
function LanesHero(props: Omit<HeroProps, "offerings">) {
  const locale = props.locale;
  const city = place(props.studio);
  return (
    <section className="relative overflow-hidden text-site-hero-ink">
      <div aria-hidden="true" className="site-water" />
      <div aria-hidden="true" className="site-caustics" />
      <div aria-hidden="true" className="site-lane-line hidden md:block" />
      <div aria-hidden="true" className="site-rope absolute inset-x-0 top-5" />
      <div className="relative mx-auto max-w-6xl px-5 pt-14 pb-14 sm:px-8 sm:pt-24 sm:pb-20">
        {city ? <span className="site-label text-site-hero-muted">{city}</span> : null}
        <h1 className="site-display site-hero-title site-rise mt-4 max-w-4xl">
          {props.studio.name}
        </h1>
        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_22rem] md:items-end">
          <div className="flex flex-col gap-8">
            <Tagline
              className="site-rise site-rise-2 max-w-xl text-xl text-site-hero-muted"
              locale={locale}
              studio={props.studio}
            />
            <Actions className="site-rise site-rise-3" locale={locale} studio={props.studio} />
          </div>
          <NextUp
            className={NEXT_CARD}
            label={m.site_motif_lanes_note({}, { locale })}
            locale={locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
          />
        </div>
      </div>
      <div aria-hidden="true" className="site-rope absolute inset-x-0 bottom-14" />
      <div aria-hidden="true" className="site-deck" />
    </section>
  );
}

/** Linocut: the name beside a print of stamped sprigs, a seal, and a kraft price tag. */
function LinocutHero(props: Omit<HeroProps, "offerings">) {
  const locale = props.locale;
  const city = place(props.studio);
  const seal = m.site_motif_linocut_seal({}, { locale });
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-5 pt-8 sm:px-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:pt-14">
      <div className="flex flex-col gap-6">
        {city ? <span className="site-label text-site-accent-ink">{city}</span> : null}
        <h1 className="site-display site-hero-title site-rise">{props.studio.name}</h1>
        <Tagline
          className="site-rise site-rise-2 max-w-lg text-site-muted"
          locale={locale}
          studio={props.studio}
        />
        <Actions className="site-rise site-rise-3" locale={locale} studio={props.studio} />
      </div>
      <div className="relative pb-6">
        <div className="relative aspect-[5/4] overflow-hidden rounded-[var(--site-radius)] bg-site-sunken md:aspect-[4/5]">
          <Sprigs className="site-stamp-ink absolute inset-x-6 bottom-0 h-[88%] w-[calc(100%-3rem)]" />
          <span className="site-stamp-ink site-seal absolute top-4 right-4 block size-24 -rotate-12 sm:size-28">
            <Seal className="size-full" text={city ? `${seal} · ${city}` : seal} />
          </span>
          <p className="site-note absolute top-6 left-6 max-w-[11rem] -rotate-3">
            {m.site_motif_linocut_note({}, { locale })}
          </p>
        </div>
        <NextUp
          className="site-tag relative mx-4 -mt-10 py-4 pr-5 pl-12 text-site-ink shadow-[0_12px_24px_-14px_oklch(0.3_0.04_80/0.6)]"
          label={null}
          locale={locale}
          next={props.next}
          studio={props.studio}
          today={props.today}
        />
      </div>
    </section>
  );
}

/** Marquee: the name on a sign of chasing bulbs, spotlights sweeping the curtain. */
function MarqueeHero(props: Omit<HeroProps, "offerings">) {
  const locale = props.locale;
  const city = place(props.studio);
  return (
    <section className="relative overflow-hidden text-site-hero-ink">
      <div aria-hidden="true" className="site-curtain" />
      <div aria-hidden="true" className="site-spot -left-[12%]" />
      <div aria-hidden="true" className="site-spot -right-[12%]" />
      <div className="relative mx-auto flex max-w-5xl flex-col items-center gap-8 px-5 pt-10 pb-16 text-center sm:px-8 sm:pt-16 sm:pb-24">
        <div className="site-bulbs site-rise w-full max-w-4xl px-6 py-9 sm:px-10 sm:py-12">
          <span className="site-label text-site-hero-muted">
            {m.site_motif_marquee_showing({}, { locale })}
          </span>
          <h1 className="site-display site-hero-title mt-3">{props.studio.name}</h1>
          {city ? <span className="site-label mt-4 block text-site-hero-muted">{city}</span> : null}
        </div>
        <Tagline
          className="site-rise site-rise-2 max-w-xl text-xl text-site-hero-muted"
          locale={locale}
          studio={props.studio}
        />
        <Actions
          className="site-rise site-rise-3 justify-center"
          locale={locale}
          studio={props.studio}
        />
        <NextUp
          className={cn(NEXT_CARD, "site-session w-full max-w-sm p-5 text-left")}
          label={m.site_motif_marquee_admit({}, { locale })}
          locale={locale}
          next={props.next}
          studio={props.studio}
          today={props.today}
        />
      </div>
    </section>
  );
}
