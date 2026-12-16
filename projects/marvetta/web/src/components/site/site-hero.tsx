/**
 * The top of a studio's home page, composed differently for each theme:
 * a fight poster with a marquee (bold), a magazine masthead (editorial), a
 * soft panel with drifting shapes (soft), a glow over a grid (midnight), a
 * northern-lights split (nordic) and a calm card with the studio's monogram
 * (classic). All of them say the same things: the name, the tagline, where,
 * what's next, and the way to book.
 */
import { Link } from "@tanstack/react-router";
import type {
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import type { ThemeKey } from "@marvetta/backend/src/studioOptions";
import { cn } from "cn";
import { ArrowRightIcon, MapPinIcon } from "lucide-react";
import type { ReactNode } from "react";

import { dayHeading, kindTitle } from "@/components/site/site-text";
import { formatTimeIn, initials, localizedIn } from "@/lib/format";
import { groupOfferings } from "@/lib/studio-site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

export type HeroProps = {
  locale: Locale;
  next: PublicSession | null;
  offerings: ReadonlyArray<PublicOffering>;
  studio: PublicStudio;
  today: string;
};

/** The hero for the studio's theme. */
export function StudioHero(props: HeroProps) {
  const heroes = {
    bold: BoldHero,
    classic: ClassicHero,
    editorial: EditorialHero,
    midnight: MidnightHero,
    nordic: NordicHero,
    soft: SoftHero,
  } satisfies Record<ThemeKey, (props: HeroProps) => ReactNode>;
  const Hero = heroes[props.studio.theme];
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
  locale: Locale;
  next: PublicSession | null;
  studio: PublicStudio;
  today: string;
  tone: "card" | "plain";
}) {
  const next = props.next;
  if (!next) {
    return null;
  }
  const locale = props.locale;
  return (
    <Link
      className={cn(
        "group flex items-center gap-4",
        props.tone === "card" && "site-card p-4 pr-5 text-site-ink",
        props.className,
      )}
      params={{ handle: props.studio.slug, offeringId: next.offeringId }}
      resetScroll={false}
      search={{ session: next._id }}
      to="/$handle/$offeringId/book"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="site-label opacity-70">{m.site_hero_next({}, { locale })}</span>
        <span className="truncate font-bold">{localizedIn(next.title, locale)}</span>
        <span className="site-numerals text-sm opacity-80">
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

/** Bold: a dark poster, the name huge in capitals, stripes, and a marquee of what's on. */
function BoldHero(props: HeroProps) {
  const city = place(props.studio);
  const titles = props.offerings.map((offering) => localizedIn(offering.title, props.locale));
  return (
    <section className="relative overflow-hidden bg-site-hero text-site-hero-ink">
      <div
        aria-hidden="true"
        className="site-stripes absolute top-0 -right-16 h-full w-64 -skew-x-12 opacity-80 [mask-image:linear-gradient(to_left,black,transparent)] sm:w-96"
      />
      <div className="relative mx-auto max-w-6xl px-5 pt-8 pb-14 sm:px-8 sm:pt-14 sm:pb-20">
        {city ? (
          <span className="site-chip site-rise">
            <MapPinIcon aria-hidden="true" className="size-3.5" />
            {city}
          </span>
        ) : null}
        <h1 className="site-display site-hero-title site-rise site-rise-2 mt-6 max-w-5xl">
          {props.studio.name}
        </h1>
        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-end">
          <div className="site-rise site-rise-3 flex flex-col gap-8">
            <Tagline
              className="max-w-xl text-xl text-site-hero-muted"
              locale={props.locale}
              studio={props.studio}
            />
            <Actions className="" locale={props.locale} studio={props.studio} />
          </div>
          <NextUp
            className="md:rotate-2"
            locale={props.locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
            tone="card"
          />
        </div>
      </div>
      {titles.length > 0 ? (
        <div className="site-marquee border-y-2 border-site-ink bg-site-accent py-3 text-site-on-accent">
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

/** Editorial: a masthead rule, the name set like a cover, the tagline in italics beside the story. */
function EditorialHero(props: HeroProps) {
  const locale = props.locale;
  const city = place(props.studio);
  const kinds = groupOfferings(props.offerings).map((group) => kindTitle(group.kind, locale));
  const about = localizedIn(props.studio.about, locale);
  return (
    <section className="mx-auto max-w-6xl px-5 pt-6 sm:px-8 sm:pt-10">
      <div className="site-label flex flex-wrap justify-between gap-x-6 gap-y-1 border-y border-site-ink py-2.5">
        <span>{city}</span>
        <span className="hidden sm:inline">{kinds.join(" · ")}</span>
        <span>{props.studio.slug}</span>
      </div>
      <h1 className="site-display site-hero-title site-rise mt-8 sm:mt-12">{props.studio.name}</h1>
      <div className="mt-10 grid gap-10 border-t border-site-line pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] md:gap-16">
        <div className="flex flex-col gap-8">
          {localizedIn(props.studio.tagline, locale) ? (
            <p className="site-display text-3xl leading-tight italic sm:text-4xl">
              {localizedIn(props.studio.tagline, locale)}
            </p>
          ) : null}
          <NextUp
            className="border-t border-site-line pt-4"
            locale={props.locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
            tone="plain"
          />
        </div>
        <div className="flex flex-col gap-8">
          {about ? <p className="site-dropcap text-lg leading-relaxed">{about}</p> : null}
          <Actions className="" locale={props.locale} studio={props.studio} />
        </div>
      </div>
    </section>
  );
}

/** Soft: a rounded panel washed in the accent, with slow drifting shapes. */
function SoftHero(props: Omit<HeroProps, "offerings">) {
  const city = place(props.studio);
  return (
    <section className="px-3 pt-1 sm:px-6">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-site-hero px-6 py-16 text-center sm:py-24">
        <div
          aria-hidden="true"
          className="site-blob -top-24 -left-20 size-80 bg-[color-mix(in_oklab,var(--site-accent)_32%,transparent)] sm:size-[28rem]"
        />
        <div
          aria-hidden="true"
          className="site-blob -right-24 -bottom-32 size-96 bg-[color-mix(in_oklab,var(--site-accent)_22%,white)] [animation-delay:-6s] sm:size-[32rem]"
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center gap-6">
          {city ? <span className="site-label text-site-accent-ink">{city}</span> : null}
          <h1 className="site-display site-hero-title site-rise">{props.studio.name}</h1>
          <Tagline
            className="site-rise site-rise-2 max-w-xl text-xl text-site-muted"
            locale={props.locale}
            studio={props.studio}
          />
          <Actions
            className="site-rise site-rise-3 justify-center"
            locale={props.locale}
            studio={props.studio}
          />
          <NextUp
            className="mt-4 w-full max-w-sm rounded-full bg-site-surface/80 px-6 py-3 text-left shadow-sm backdrop-blur"
            locale={props.locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
            tone="plain"
          />
        </div>
      </div>
    </section>
  );
}

/** Midnight: a glowing orb over a faint grid, the name in a technical grotesk. */
function MidnightHero(props: Omit<HeroProps, "offerings">) {
  const city = place(props.studio);
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="site-grid-bg absolute inset-0" />
      <div
        aria-hidden="true"
        className="site-orb absolute -top-48 right-[-14rem] size-[36rem] rounded-full opacity-70 sm:right-[-6rem]"
      />
      <div className="relative mx-auto max-w-6xl px-5 pt-14 pb-20 sm:px-8 sm:pt-24 sm:pb-28">
        {city ? (
          <span className="site-label inline-flex items-center gap-2 rounded-full border border-site-line px-3 py-1.5 text-site-muted">
            <span className="size-1.5 rounded-full bg-site-accent shadow-[0_0_12px_var(--site-accent)]" />
            {city}
          </span>
        ) : null}
        <h1 className="site-display site-hero-title site-rise mt-6 max-w-4xl">
          {props.studio.name}
        </h1>
        <Tagline
          className="site-rise site-rise-2 mt-6 max-w-xl text-xl text-site-muted"
          locale={props.locale}
          studio={props.studio}
        />
        <div className="site-rise site-rise-3 mt-10 grid gap-6 md:grid-cols-[minmax(0,1fr)_22rem] md:items-end">
          <Actions className="" locale={props.locale} studio={props.studio} />
          <NextUp
            className=""
            locale={props.locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
            tone="card"
          />
        </div>
      </div>
    </section>
  );
}

/** Nordic: light type on white beside a northern-lights panel. */
function NordicHero(props: Omit<HeroProps, "offerings">) {
  const city = place(props.studio);
  return (
    <section className="mx-auto grid max-w-6xl gap-8 px-5 pt-8 pb-4 sm:px-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pt-14">
      <div className="flex flex-col justify-center gap-7 py-4">
        {city ? <span className="site-label text-site-muted">{city}</span> : null}
        <h1 className="site-display site-hero-title site-rise">{props.studio.name}</h1>
        <Tagline
          className="site-rise site-rise-2 max-w-md text-site-muted"
          locale={props.locale}
          studio={props.studio}
        />
        <Actions className="site-rise site-rise-3" locale={props.locale} studio={props.studio} />
      </div>
      <div className="site-aurora relative flex min-h-72 items-end overflow-hidden rounded-[var(--site-radius)] p-4 sm:p-6 md:min-h-[28rem]">
        <div aria-hidden="true" className="site-aurora-stars absolute inset-0" />
        <NextUp
          className="relative w-full rounded-[var(--site-radius-sm)] bg-white/85 p-4 text-site-ink backdrop-blur"
          locale={props.locale}
          next={props.next}
          studio={props.studio}
          today={props.today}
          tone="plain"
        />
      </div>
    </section>
  );
}

/** Classic: a calm card with the studio's monogram on its accent. */
function ClassicHero(props: Omit<HeroProps, "offerings">) {
  const city = place(props.studio);
  return (
    <section className="mx-auto max-w-6xl px-5 pt-4 sm:px-8 sm:pt-8">
      <div className="grid overflow-hidden rounded-[var(--site-radius)] bg-site-hero md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6 p-8 sm:p-12">
          {city ? <span className="site-label text-site-accent-ink">{city}</span> : null}
          <h1 className="site-display site-hero-title site-rise">{props.studio.name}</h1>
          <Tagline
            className="site-rise site-rise-2 max-w-lg text-site-muted"
            locale={props.locale}
            studio={props.studio}
          />
          <Actions
            className="site-rise site-rise-3 mt-2"
            locale={props.locale}
            studio={props.studio}
          />
        </div>
        <div className="relative flex min-h-56 flex-col justify-end overflow-hidden bg-site-accent p-6 text-site-on-accent sm:p-8">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 size-96 rounded-full border border-current/20 select-none"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-8 -right-8 size-72 rounded-full border border-current/25 select-none"
          />
          <span
            aria-hidden="true"
            className="site-display pointer-events-none absolute top-8 right-8 flex size-44 items-center justify-center rounded-full bg-current/12 text-6xl leading-none select-none sm:size-48 sm:text-7xl"
          >
            {initials(props.studio.name)}
          </span>
          <NextUp
            className="relative"
            locale={props.locale}
            next={props.next}
            studio={props.studio}
            today={props.today}
            tone="card"
          />
        </div>
      </div>
    </section>
  );
}
