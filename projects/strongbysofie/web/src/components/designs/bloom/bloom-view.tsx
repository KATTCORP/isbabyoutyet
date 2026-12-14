import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import type { ComponentType } from "react";

import { BloomCourseCard } from "@/components/designs/bloom/bloom-course-card";
import {
  BloomArrow,
  BloomFeet,
  BloomFlower,
  BloomGlove,
  BloomHeart,
  BloomMoon,
  BloomSprig,
  BloomWave,
} from "@/components/designs/bloom/bloom-ornaments";
import {
  BloomAbout,
  BloomBabies,
  BloomBringAndVenue,
  BloomCommunity,
  BloomContact,
  BloomFaq,
  BloomFooter,
  BloomPersonalTraining,
  BloomTerms,
  BloomTraining,
} from "@/components/designs/bloom/bloom-sections";
import { BloomPhoto, SectionIntro } from "@/components/designs/bloom/bloom-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { photos } from "@/lib/placeholder-photos";
import { INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type BloomViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
  { id: "courses", label: m.nav_courses },
  { id: "training", label: m.nav_training },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

/**
 * "Soft Strength": a light, tender page for mums who have just had a baby.
 * Oat paper, blush and apricot washes, arched photo frames, fine-line
 * sprigs and a soft serif. Reassurance first, then the courses as gentle
 * cards. All motion is CSS and stops under `prefers-reduced-motion`.
 *
 * @internal Presentational; the `/designs/bloom` route feeds it.
 */
export function BloomView(props: BloomViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="bloom min-h-dvh overflow-x-clip">
      <BloomHeader />
      <main>
        <BloomHero />
        <BloomPromises />
        <BloomTagline />
        <BloomCourses courses={props.courses} locale={props.locale} />
        <BloomTraining />
        <BloomBabies />
        <BloomBringAndVenue venue={venue} />
        <BloomCommunity />
        <BloomAbout />
        <BloomPersonalTraining />
        <BloomFaq />
        <BloomTerms />
        <BloomContact />
      </main>
      <BloomFooter />
    </div>
  );
}

function BloomHeader() {
  return (
    <header className="mx-auto max-w-6xl px-5 pt-5 sm:px-8 sm:pt-7">
      <div className="flex items-center justify-between gap-3">
        <a className="group flex items-center gap-2 rounded-full py-1 pr-2" href="#top">
          <BloomFlower className="size-8 text-(--bloom-terracotta) transition-transform duration-500 group-hover:rotate-45 motion-reduce:transition-none" />
          <span className="bloom-serif text-[1.45rem] leading-none text-(--bloom-plum) sm:text-[1.7rem]">
            {m.app_name()}
          </span>
        </a>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            className="hidden min-h-10 items-center rounded-full px-3 text-sm font-bold text-(--bloom-muted) hover:bg-(--bloom-blush) hover:text-(--bloom-ink) sm:inline-flex"
            to="/designs"
          >
            {m.design_bloom_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
      <nav aria-label={m.design_bloom_nav_label()} className="bloom-nav mt-3">
        <ul className="-mx-5 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {navItems.map((item) => (
            <li className="shrink-0" key={item.id}>
              <a href={`#${item.id}`}>{item.label()}</a>
            </li>
          ))}
          <li className="shrink-0 sm:hidden">
            <Link className="text-(--bloom-muted)" to="/designs">
              {m.design_bloom_back()}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

function BloomHero() {
  return (
    <section
      className="mx-auto grid max-w-6xl scroll-mt-6 gap-14 px-5 pt-10 pb-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:pt-16 lg:pb-24"
      id="top"
    >
      <div>
        <p className="bloom-eyebrow">{m.design_bloom_hero_eyebrow()}</p>
        <h1 className="bloom-serif mt-6 text-[clamp(3.1rem,13vw,6.6rem)] leading-[0.98] text-(--bloom-plum)">
          {m.hero_title()}
        </h1>
        <p className="mt-7 max-w-xl text-lg leading-relaxed sm:text-xl">{m.hero_body()}</p>
        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
          <a className="bloom-button bloom-button--plum text-lg" href="#courses">
            {m.hero_cta()}
            <BloomArrow className="size-5" />
          </a>
          <a className="bloom-link text-lg" href="#training">
            {m.hero_cta_secondary()}
          </a>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[21rem] sm:max-w-md">
        <span
          aria-hidden="true"
          className="bloom-blob absolute -inset-x-8 top-10 -bottom-6 bg-(--bloom-apricot-soft) sm:-inset-x-14"
        />
        <span
          aria-hidden="true"
          className="bloom-blob bloom-blob--b absolute -top-4 -right-6 size-36 bg-(--bloom-blush) sm:-right-12 sm:size-48"
        />
        <BloomSprig className="bloom-sway absolute -bottom-2 -left-10 h-44 w-16 text-(--bloom-sage) sm:-left-16 sm:h-56 sm:w-20" />
        <BloomPhoto
          className="bloom-arch bloom-ringed relative aspect-[4/5] shadow-[0_30px_60px_-35px_rgb(90_39_71/0.55)]"
          eager
          photo={photos.babyHold}
        />
        <BloomPhoto
          className="bloom-round absolute -bottom-8 -left-3 size-28 border-[6px] border-(--bloom-paper) sm:-left-12 sm:size-36"
          eager
          photo={photos.babyFeet}
        />
        <div className="absolute -right-2 bottom-12 max-w-[13rem] rotate-3 rounded-[1.5rem] bg-(--bloom-card) px-4 py-3 shadow-[0_18px_40px_-24px_rgb(90_39_71/0.5)] sm:-right-10">
          <p className="bloom-serif bloom-italic text-xl leading-tight text-(--bloom-plum)">
            {m.design_bloom_hero_note()}
          </p>
          <p className="mt-1 text-sm font-semibold text-(--bloom-muted)">
            {m.design_bloom_hero_note_small()}
          </p>
        </div>
      </div>
    </section>
  );
}

type Reassurance = {
  readonly body: () => string;
  readonly icon: ComponentType<{ readonly className: string }>;
  readonly title: () => string;
};

const promises = [
  {
    body: m.design_bloom_promise_come_body,
    icon: BloomHeart,
    title: m.design_bloom_promise_come_title,
  },
  {
    body: m.design_bloom_promise_babies_body,
    icon: BloomFeet,
    title: m.design_bloom_promise_babies_title,
  },
  {
    body: m.design_bloom_promise_adapted_body,
    icon: BloomMoon,
    title: m.design_bloom_promise_adapted_title,
  },
  {
    body: m.design_bloom_promise_strong_body,
    icon: BloomGlove,
    title: m.design_bloom_promise_strong_title,
  },
] as const satisfies ReadonlyArray<Reassurance>;

/** Reassurance up front: what a new mum wants to know before anything else. */
function BloomPromises() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-8 sm:px-8">
      <div className="rounded-[2.5rem] bg-(--bloom-oat) px-6 py-9 sm:px-10 sm:py-11">
        <h2 className="bloom-eyebrow">{m.design_bloom_promises_title()}</h2>
        <ul className="mt-7 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-7">
          {promises.map((promise) => (
            <li className="flex gap-4 lg:flex-col" key={promise.title()}>
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-terracotta)">
                <promise.icon className="size-8" />
              </span>
              <div>
                <h3 className="bloom-serif text-[1.4rem] leading-tight text-(--bloom-plum)">
                  {promise.title()}
                </h3>
                <p className="mt-1.5 leading-relaxed">{promise.body()}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Her caption, set quietly in a blush band. */
function BloomTagline() {
  return (
    <div className="mt-12">
      <BloomWave fill="var(--bloom-blush)" flip={false} />
      <div className="bg-(--bloom-blush) px-6 py-14 text-center sm:py-20">
        <BloomFlower className="mx-auto size-10 text-(--bloom-terracotta)" />
        <p className="bloom-serif bloom-italic mx-auto mt-5 max-w-3xl text-[clamp(2.4rem,8vw,4.5rem)] leading-[1.02] text-(--bloom-plum)">
          {m.tagline_show_them()}
        </p>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed sm:text-xl">
          {m.tagline_body()}
        </p>
      </div>
      <BloomWave fill="var(--bloom-blush)" flip />
    </div>
  );
}

function BloomCourses(props: BloomViewProps) {
  return (
    <section className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20 sm:px-8 sm:py-24" id="courses">
      <SectionIntro eyebrow={m.design_bloom_courses_eyebrow()} title={m.courses_title()}>
        <p className="mt-5 text-lg leading-relaxed">{m.courses_intro()}</p>
      </SectionIntro>
      {props.courses.length === 0 ? (
        <p className="bloom-card mt-12 max-w-2xl rounded-[2rem] px-7 py-8 text-lg leading-relaxed">
          {m.courses_empty()}{" "}
          <a className="bloom-link" href={INSTAGRAM_URL}>
            {m.contact_instagram_label()}
          </a>
        </p>
      ) : (
        <ul className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3 lg:gap-7">
          {props.courses.map((course) => (
            <li key={course.id}>
              <BloomCourseCard course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
