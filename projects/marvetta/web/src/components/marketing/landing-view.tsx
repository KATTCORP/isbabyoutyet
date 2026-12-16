/**
 * The home page: what Marvetta is, shown with the product itself. Every
 * picture is a real component with fixture data (`product-shots.tsx`).
 */
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ArrowUpRightIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CheckIcon,
  LanguagesIcon,
  ListOrderedIcon,
  PaletteIcon,
  SmartphoneIcon,
  UsersRoundIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  arrowLinkClass,
  Disclosure,
  InviteAndDemoLinks,
  LinkArrow,
  Section,
  SectionIntro,
} from "@/components/marketing/marketing-ui";
import {
  BilingualShot,
  BookedToast,
  BookingShot,
  CalendarShot,
  ClientsShot,
  DemoStudioShot,
  FullSessionShot,
  ScheduleShot,
  SessionListShot,
  StudioPageShot,
  ThemeGallery,
} from "@/components/marketing/product-shots";
import { WaitlistSection } from "@/components/waitlist";
import type { WaitlistFormProps } from "@/components/waitlist";
import { FAQ } from "@/content/faq";
import { DEMO_PUBLIC_STUDIO } from "@/content/showcase";
import { MARVETTA_FEE_BASIS_POINTS, percentOf } from "@/lib/pricing";
import { studioPagePath } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Who it's for: the disciplines the first studios teach. */
const DISCIPLINES = [
  () => m.mk_for_muay_thai(),
  () => m.mk_for_yoga(),
  () => m.mk_for_pilates(),
  () => m.mk_for_mums(),
  () => m.mk_for_pt(),
  () => m.mk_for_strength(),
  () => m.mk_for_boxing(),
  () => m.mk_for_mobility(),
] as const;

const STEPS = [
  { body: () => m.mk_step_1_body(), title: () => m.mk_step_1_title() },
  { body: () => m.mk_step_2_body(), title: () => m.mk_step_2_title() },
  { body: () => m.mk_step_3_body(), title: () => m.mk_step_3_title() },
] as const;

/** The opening: the promise, the two actions, and the product on a stage. */
function Hero(props: { locale: Locale }) {
  return (
    <section aria-labelledby="hero-title" className="mk-wash relative overflow-x-clip">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-5 pt-14 text-center sm:px-8 sm:pt-24">
        <span className="mk-rise inline-flex items-center gap-2 rounded-full border border-mk-line bg-mk-paper-raised/70 px-3.5 py-1.5 text-sm font-medium text-mk-ink-muted">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-mk-plum" />
          {m.mk_hero_badge()}
        </span>
        <h1
          className="mk-display mk-rise mk-rise-2 mt-7 text-[3.1rem] sm:text-7xl lg:text-[5.6rem]"
          id="hero-title"
        >
          {m.mk_hero_title_start()} <em>{m.mk_hero_title_em()}</em>
          {m.mk_hero_title_end()}
        </h1>
        <p className="mk-rise mk-rise-3 mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-mk-ink-muted sm:text-xl">
          {m.mk_hero_lead()}
        </p>
        <div className="mk-rise mk-rise-4 mt-9 flex flex-col items-center gap-5">
          <InviteAndDemoLinks tone="paper" />
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-mk-ink-muted">
            {[m.mk_hero_point_fee(), m.mk_hero_point_languages(), m.mk_hero_point_payments()].map(
              (point) => (
                <li className="flex items-center gap-1.5" key={point}>
                  <CheckIcon aria-hidden="true" className="size-4 text-mk-plum" />
                  {point}
                </li>
              ),
            )}
          </ul>
        </div>
      </div>

      <div className="relative mx-auto mt-14 max-w-6xl px-5 pb-20 sm:mt-20 sm:px-8 sm:pb-28">
        <div aria-hidden="true" className="mk-grid absolute inset-0 -top-10" />
        <div className="mk-rise mk-rise-4 relative mx-auto lg:w-[50rem]">
          <StudioPageShot className="mk-fade h-[30rem] sm:h-[40rem]" locale={props.locale} />
          <BookedToast className="mk-float absolute top-24 -left-6 hidden sm:flex lg:-left-28" />
          <SessionListShot className="mk-float-slow absolute -bottom-20 -left-52 hidden w-[25rem] xl:block" />
          <BookingShot
            className="mk-float absolute -right-6 -bottom-10 hidden h-[31rem] w-[16rem] md:flex lg:-right-44"
            locale={props.locale}
          />
        </div>
      </div>
    </section>
  );
}

/** Muay Thai · Yoga · Pilates · …, drifting past. */
function ForWhom() {
  const items = [...DISCIPLINES, ...DISCIPLINES];
  return (
    <section aria-labelledby="for-whom" className="border-y border-mk-line bg-mk-paper-raised py-8">
      <h2 className="mk-eyebrow mb-5 text-center text-mk-ink-muted" id="for-whom">
        {m.mk_for_title()}
      </h2>
      <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        <ul className="mk-marquee flex w-max items-center gap-10 pr-10">
          {items.map((label, index) => (
            <li
              aria-hidden={index >= DISCIPLINES.length}
              className="mk-display flex items-center gap-10 text-3xl whitespace-nowrap text-mk-ink/80 sm:text-4xl"
              key={index}
            >
              {label()}
              <span aria-hidden="true" className="text-xl text-mk-plum">
                {"✦"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <Section className="" id="how" labelledBy="how-title">
      <SectionIntro
        eyebrow={m.mk_how_eyebrow()}
        id="how-title"
        lead={m.mk_how_lead()}
        title={m.mk_how_title()}
      />
      <ol className="mt-14 grid gap-5 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li
            className="mk-reveal flex flex-col gap-4 rounded-mk-lg border border-mk-line bg-mk-paper-raised p-7"
            key={step.title()}
          >
            <span className="mk-display text-6xl text-mk-plum tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="mk-display text-2xl">{step.title()}</h3>
            <p className="leading-relaxed text-mk-ink-muted">{step.body()}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** One tile of the feature grid: words on top, a real piece of the product below. */
function FeatureTile(props: {
  anchor: string;
  body: string;
  children: ReactNode;
  className: string;
  icon: LucideIcon;
  title: string;
}) {
  const Icon = props.icon;
  return (
    <li
      className={cn(
        "mk-reveal group flex flex-col overflow-hidden rounded-mk-xl border border-mk-line bg-mk-paper-raised",
        props.className,
      )}
    >
      <div className="flex flex-col gap-3 p-7 pb-6">
        <span className="flex size-10 items-center justify-center rounded-full bg-mk-plum-soft text-mk-plum-ink">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <h3 className="mk-display text-2xl">{props.title}</h3>
        <p className="leading-relaxed text-mk-ink-muted">{props.body}</p>
        <Link className={cn(arrowLinkClass, "text-sm")} hash={props.anchor} to="/features">
          {m.mk_feature_more()}
          <LinkArrow />
        </Link>
      </div>
      <div className="relative mt-auto min-h-0 flex-1 overflow-hidden bg-mk-paper-sunken px-6 pt-6">
        {props.children}
      </div>
    </li>
  );
}

function Features(props: { locale: Locale }) {
  return (
    <Section className="pt-0 sm:pt-0" id="features" labelledBy="features-title">
      <SectionIntro
        eyebrow={m.mk_features_eyebrow()}
        id="features-title"
        lead={m.mk_features_lead()}
        title={m.mk_features_title()}
      />
      <ul className="mt-14 grid gap-5 lg:grid-cols-6">
        <FeatureTile
          anchor="studio-page"
          body={m.mk_feature_page_body()}
          className="lg:col-span-4"
          icon={PaletteIcon}
          title={m.mk_feature_page_title()}
        >
          <div className="mk-fade h-64 overflow-hidden">
            <ThemeGallery count={3} locale={props.locale} />
          </div>
        </FeatureTile>
        <FeatureTile
          anchor="booking"
          body={m.mk_feature_booking_body()}
          className="lg:col-span-2"
          icon={SmartphoneIcon}
          title={m.mk_feature_booking_title()}
        >
          <BookingShot className="mx-auto -mb-40 h-[28rem] w-64" locale={props.locale} />
        </FeatureTile>
        <FeatureTile
          anchor="schedule"
          body={m.mk_feature_schedule_body()}
          className="lg:col-span-3"
          icon={CalendarDaysIcon}
          title={m.mk_feature_schedule_title()}
        >
          <ScheduleShot className="mk-fade -mr-16 h-72" />
        </FeatureTile>
        <FeatureTile
          anchor="waitlists"
          body={m.mk_feature_waitlist_body()}
          className="lg:col-span-3"
          icon={ListOrderedIcon}
          title={m.mk_feature_waitlist_title()}
        >
          <div className="flex h-72 items-start justify-center gap-4">
            <FullSessionShot className="shrink-0" locale={props.locale} />
          </div>
        </FeatureTile>
        <FeatureTile
          anchor="clients"
          body={m.mk_feature_clients_body()}
          className="lg:col-span-2"
          icon={UsersRoundIcon}
          title={m.mk_feature_clients_title()}
        >
          <ClientsShot className="mk-fade -mr-40 h-64" />
        </FeatureTile>
        <FeatureTile
          anchor="calendar"
          body={m.mk_feature_calendar_body()}
          className="lg:col-span-2"
          icon={CalendarCheckIcon}
          title={m.mk_feature_calendar_title()}
        >
          <CalendarShot
            className="mx-auto -mb-40 h-[28rem] w-64"
            locale={props.locale}
            scrolled={true}
          />
        </FeatureTile>
        <FeatureTile
          anchor="languages"
          body={m.mk_feature_languages_body()}
          className="lg:col-span-2"
          icon={LanguagesIcon}
          title={m.mk_feature_languages_title()}
        >
          <BilingualShot className="w-[34rem] pb-6 [zoom:0.55] sm:[zoom:0.62]" />
        </FeatureTile>
      </ul>
    </Section>
  );
}

function DemoTeaser(props: { locale: Locale }) {
  return (
    <section
      aria-labelledby="demo-title"
      className="mk-night overflow-x-clip px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="mk-reveal flex flex-col items-start gap-5">
          <span className="mk-eyebrow text-mk-on-night-muted">{m.mk_demo_eyebrow()}</span>
          <h2 className="mk-display text-4xl sm:text-5xl" id="demo-title">
            {m.mk_demo_title()}
          </h2>
          <p className="max-w-lg text-lg leading-relaxed text-mk-on-night-muted">
            {m.mk_demo_lead({ studio: DEMO_PUBLIC_STUDIO.name })}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-mk-on-night px-6 font-semibold text-mk-night transition hover:-translate-y-px"
              href={studioPagePath(DEMO_PUBLIC_STUDIO.slug)}
            >
              {m.mk_demo_open({ studio: DEMO_PUBLIC_STUDIO.name })}
              <ArrowUpRightIcon aria-hidden="true" className="size-4" />
            </a>
            <Link
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-mk-on-night/25 px-6 font-semibold text-mk-on-night transition hover:bg-mk-on-night/10"
              to="/demo"
            >
              {m.mk_demo_tour()}
            </Link>
          </div>
        </div>
        <DemoStudioShot
          className="mk-fade h-[26rem] sm:h-[30rem] lg:-mr-24"
          locale={props.locale}
        />
      </div>
    </section>
  );
}

function Testimonial() {
  return (
    <Section className="" id={undefined} labelledBy={undefined}>
      <figure className="mk-reveal mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
        <span
          aria-hidden="true"
          className="mk-display -mb-10 text-8xl leading-none text-mk-plum/40"
        >
          {"“"}
        </span>
        <blockquote className="mk-display text-3xl leading-tight sm:text-[2.6rem]">
          <p>{m.mk_quote()}</p>
        </blockquote>
        <figcaption className="flex flex-col items-center gap-1.5">
          <span className="font-semibold">{m.mk_quote_name()}</span>
          <span className="text-mk-ink-muted">{m.mk_quote_role()}</span>
          <span className="mt-2 rounded-full bg-mk-paper-sunken px-3 py-1 text-xs text-mk-ink-muted">
            {m.mk_quote_disclaimer()}
          </span>
        </figcaption>
      </figure>
    </Section>
  );
}

function PricingTeaser() {
  const fee = percentOf(MARVETTA_FEE_BASIS_POINTS);
  return (
    <Section className="pt-0 sm:pt-0" id={undefined} labelledBy="pricing-title">
      <div className="mk-reveal grid gap-10 overflow-hidden rounded-mk-xl border border-mk-line bg-mk-paper-raised p-8 sm:p-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
        <div className="flex flex-col gap-4">
          <span className="mk-eyebrow text-mk-plum-ink">{m.mk_pricing_eyebrow()}</span>
          <h2 className="mk-display text-4xl sm:text-5xl" id="pricing-title">
            {m.mk_pricing_teaser_title()}
          </h2>
          <p className="text-lg leading-relaxed text-mk-ink-muted">
            {m.mk_pricing_teaser_body({ fee })}
          </p>
          <Link className={arrowLinkClass} to="/pricing">
            {m.mk_pricing_teaser_link()}
            <LinkArrow />
          </Link>
        </div>
        <div className="flex flex-col gap-4 rounded-mk-lg bg-mk-paper-sunken p-7">
          <span className="flex items-baseline gap-2">
            <span className="mk-display text-7xl text-mk-plum">
              {m.mk_pricing_percent({ fee })}
            </span>
            <span className="text-mk-ink-muted">{m.mk_pricing_per_booking()}</span>
          </span>
          <ul className="flex flex-col gap-2.5">
            {[
              m.mk_pricing_point_monthly(),
              m.mk_pricing_point_founding(),
              m.mk_pricing_point_today(),
            ].map((point) => (
              <li className="flex items-start gap-2.5" key={point}>
                <CheckIcon aria-hidden="true" className="mt-1 size-4 shrink-0 text-mk-plum" />
                {point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

function FaqTeaser(props: { locale: Locale }) {
  const items = FAQ[props.locale].flatMap((group) => group.items.slice(0, 1)).slice(0, 5);
  return (
    <Section className="pt-0 sm:pt-0" id={undefined} labelledBy="faq-title">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div className="mk-reveal flex flex-col items-start gap-4">
          <span className="mk-eyebrow text-mk-plum-ink">{m.mk_faq_eyebrow()}</span>
          <h2 className="mk-display text-4xl sm:text-5xl" id="faq-title">
            {m.mk_faq_teaser_title()}
          </h2>
          <Link className={arrowLinkClass} to="/faq">
            {m.mk_faq_teaser_link()}
            <LinkArrow />
          </Link>
        </div>
        <div className="border-t border-mk-line">
          {items.map((item) => (
            <Disclosure id={`faq-${item.id}`} key={item.id} question={item.question}>
              <p>{item.answer}</p>
            </Disclosure>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** The closing panel every long page ends on. */
export function ClosingCta() {
  return (
    <section aria-labelledby="closing-title" className="px-5 pb-20 sm:px-8 sm:pb-28">
      <div className="mk-night mk-reveal mx-auto flex w-full max-w-6xl flex-col items-start gap-6 overflow-hidden rounded-mk-xl px-8 py-14 sm:px-14 sm:py-20">
        <h2 className="mk-display max-w-3xl text-4xl sm:text-6xl" id="closing-title">
          {m.mk_closing_title()}
        </h2>
        <p className="max-w-xl text-lg leading-relaxed text-mk-on-night-muted">
          {m.mk_closing_body()}
        </p>
        <InviteAndDemoLinks tone="night" />
      </div>
    </section>
  );
}

/**
 * The home page.
 *
 * @internal
 */
export function LandingView(props: { locale: Locale; waitlist: WaitlistFormProps }) {
  return (
    <>
      <Hero locale={props.locale} />
      <ForWhom />
      <HowItWorks />
      <Features locale={props.locale} />
      <DemoTeaser locale={props.locale} />
      <Testimonial />
      <PricingTeaser />
      <FaqTeaser locale={props.locale} />
      <WaitlistSection {...props.waitlist} />
    </>
  );
}
