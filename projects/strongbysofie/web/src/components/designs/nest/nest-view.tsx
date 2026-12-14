import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { NestCourseCard } from "@/components/designs/nest/nest-course-card";
import { NestFirstTime } from "@/components/designs/nest/nest-first-time";
import {
  NestAbout,
  NestBabies,
  NestCommunity,
  NestContact,
  NestFaq,
  NestFooter,
  NestPersonalTraining,
  NestTerms,
  NestTraining,
} from "@/components/designs/nest/nest-sections";
import { NestIcon, NestPhoto, RingBadge, Rings } from "@/components/designs/nest/nest-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
  { id: "first-time", label: m.design_nest_nav_first_time },
  { id: "courses", label: m.nav_courses },
  { id: "training", label: m.nav_training },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

function anchorHref(id: string) {
  return `#${id}`;
}

/**
 * "The Mothers' Circle": a light, calm Scandinavian page for new mums. Sage,
 * oat and peach, one round sans, circles as the only ornament, and a
 * "first time?" walk-through of the practical worries before the courses.
 *
 * @internal Presentational; the `/designs/nest` route feeds it.
 */
export function NestView(props: NestViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="nest min-h-dvh overflow-x-clip">
      <NestHeader />
      <main>
        <NestHero />
        <NestTagline />
        <NestFirstTime courses={props.courses} locale={props.locale} venue={venue} />
        <NestCourses courses={props.courses} locale={props.locale} />
        <NestTraining />
        <NestBabies />
        <NestCommunity />
        <NestAbout />
        <NestPersonalTraining />
        <NestFaq />
        <NestTerms />
        <NestContact venue={venue} />
      </main>
      <NestFooter />
    </div>
  );
}

/** Three friends on a ring: the wordmark's little circle of mums. */
function CircleMark() {
  return (
    <svg aria-hidden="true" className="size-9 shrink-0" fill="none" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="13" stroke="var(--nest-eucalyptus)" strokeWidth="1.6" />
      <circle cx="20" cy="7" fill="var(--nest-forest)" r="5" />
      <circle cx="31.3" cy="26.5" fill="var(--nest-peach)" r="5" />
      <circle cx="8.7" cy="26.5" fill="var(--nest-sage)" r="5" />
    </svg>
  );
}

function NestHeader() {
  return (
    <header className="z-20 border-b border-(--nest-oat)/70 bg-(--nest-bg)/90 backdrop-blur-md md:sticky md:top-0">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <a className="flex items-center gap-2.5 rounded-full pr-2" href={anchorHref("top")}>
          <CircleMark />
          <span className="text-xl font-semibold tracking-tight">{m.app_name()}</span>
        </a>
        <nav
          aria-label={m.design_nest_nav_label()}
          className="order-last -mx-4 w-[calc(100%+2rem)] lg:order-none lg:mx-0 lg:w-auto"
        >
          <ul className="flex gap-1 overflow-x-auto px-4 pb-1 lg:px-0 lg:pb-0">
            {navItems.map((item) => (
              <li className="shrink-0" key={item.id}>
                <a
                  className="inline-flex min-h-10 items-center rounded-full px-3.5 text-[0.95rem] font-medium text-(--nest-muted) hover:bg-(--nest-sage-soft) hover:text-(--nest-ink)"
                  href={anchorHref(item.id)}
                >
                  {item.label()}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-1">
          <Link
            className="hidden min-h-10 items-center rounded-full px-3 text-sm text-(--nest-muted) sm:inline-flex underline decoration-(--nest-oat) underline-offset-4 hover:text-(--nest-ink) hover:decoration-(--nest-eucalyptus)"
            to="/designs"
          >
            {m.design_nest_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
    </header>
  );
}

type HeroPoint = {
  readonly icon: "baby" | "heart" | "check";
  readonly text: () => string;
};

const heroPoints = [
  { icon: "baby", text: m.design_nest_hero_point_babies },
  { icon: "heart", text: m.design_nest_hero_point_adapted },
  { icon: "check", text: m.design_nest_hero_point_mums },
] as const satisfies ReadonlyArray<HeroPoint>;

function NestHero() {
  return (
    <section
      className="mx-auto grid max-w-6xl gap-14 px-4 pt-10 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:pt-20 lg:pb-24"
      id="top"
    >
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-(--nest-sage-soft) px-3.5 py-1.5 text-sm font-semibold text-(--nest-forest)">
          <NestIcon className="size-4" name="glove" />
          {m.hero_kicker()}
        </p>
        <h1 className="nest-heading mt-6 text-[clamp(3rem,11vw,5.75rem)] leading-[0.98]">
          {m.hero_title()}
        </h1>
        <p className="mt-6 max-w-xl text-lg text-(--nest-muted) sm:text-xl">{m.hero_body()}</p>
        <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a
            className="nest-lift inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-(--nest-forest) px-7 text-lg font-semibold text-(--nest-card) shadow-[0_12px_24px_-16px_var(--nest-forest)] hover:bg-(--nest-forest-deep)"
            href={anchorHref("courses")}
          >
            {m.hero_cta()}
            <NestIcon className="size-5" name="arrow" />
          </a>
          <a
            className="nest-lift inline-flex min-h-14 items-center justify-center rounded-full border-2 border-(--nest-oat) bg-(--nest-card) px-7 text-lg font-semibold text-(--nest-forest) hover:border-(--nest-eucalyptus)"
            href={anchorHref("first-time")}
          >
            {m.design_nest_hero_cta_first_time()}
          </a>
        </div>
        <ul className="mt-10 grid gap-3 sm:grid-cols-3 sm:gap-4">
          {heroPoints.map((point) => (
            <li className="flex items-center gap-3 sm:flex-col sm:items-start" key={point.icon}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--nest-peach-soft) text-(--nest-rose-ink)">
                <NestIcon className="size-5" name={point.icon} />
              </span>
              <span className="text-[0.95rem] leading-snug font-medium">{point.text()}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[32rem]">
        <Rings className="absolute inset-0 size-full" />
        <NestPhoto
          className="absolute top-[8%] left-[12%] w-[78%] aspect-square"
          eager
          imageClassName="object-[50%_35%]"
          photo={photos.babyHold}
        />
        <NestPhoto
          className="absolute bottom-[1%] left-0 w-[34%] aspect-square shadow-[0_0_0_0.5rem_var(--nest-bg)]"
          eager
          imageClassName="object-[65%_50%]"
          photo={photos.glovesPortrait}
        />
        <RingBadge className="absolute top-0 right-0 w-[30%]" text={m.design_nest_hero_ring()} />
        <p className="absolute right-0 bottom-[6%] max-w-[58%] rounded-3xl bg-(--nest-card) px-4 py-3 text-[0.95rem] leading-snug font-medium shadow-[0_18px_40px_-20px_rgb(36_51_46/0.45)] sm:px-5 sm:py-4 sm:text-base">
          {m.design_nest_hero_note()}
        </p>
      </div>
    </section>
  );
}

function NestTagline() {
  return (
    <section className="px-3 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] bg-(--nest-sage-soft) px-6 py-16 text-center sm:py-20">
        <Rings className="absolute -top-24 -left-24 hidden size-72 opacity-80 sm:block" />
        <Rings className="absolute -right-28 -bottom-28 size-60 rotate-180 opacity-80 sm:size-80" />
        <p className="nest-heading relative text-[clamp(2.2rem,7vw,4rem)] text-(--nest-forest)">
          {m.tagline_show_them()}
        </p>
        <p className="relative mx-auto mt-5 max-w-2xl text-lg sm:text-xl">{m.tagline_body()}</p>
      </div>
    </section>
  );
}

function NestCourses(props: NestViewProps) {
  return (
    <section className="bg-(--nest-sand)" id="courses">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="max-w-2xl">
          <p className="nest-kicker">{m.design_nest_courses_kicker()}</p>
          <h2 className="nest-heading mt-4 text-[clamp(2.1rem,6vw,3.4rem)]">{m.courses_title()}</h2>
          <p className="mt-5 text-lg text-(--nest-muted)">{m.courses_intro()}</p>
        </div>
        {props.courses.length === 0 ? (
          <p className="mt-12 rounded-[2rem] bg-(--nest-card) p-8 text-lg">{m.courses_empty()}</p>
        ) : (
          <ul className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {props.courses.map((course) => (
              <li key={course.id}>
                <NestCourseCard course={course} locale={props.locale} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
