import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { ZineCourseCard } from "@/components/designs/zine/zine-course-card";
import { ZineArrow, ZineCircle, ZineHeart, ZineStar } from "@/components/designs/zine/zine-doodles";
import {
  ZineAbout,
  ZineBabies,
  ZineBringAndVenue,
  ZineCommunity,
  ZineContact,
  ZineFaq,
  ZineFooter,
  ZinePersonalTraining,
  ZineTerms,
  ZineTraining,
} from "@/components/designs/zine/zine-sections";
import { Overprint, SectionHeading, Tape, ZinePhoto } from "@/components/designs/zine/zine-ui";
import { ZINE_PAGES, anchorHref } from "@/components/designs/zine/zine-pages";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type ZineViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
  readonly page: number;
};

const navItems = [
  { id: "courses", label: m.nav_courses, page: ZINE_PAGES.courses },
  { id: "training", label: m.nav_training, page: ZINE_PAGES.training },
  { id: "about", label: m.nav_about, page: ZINE_PAGES.about },
  { id: "faq", label: m.nav_faq, page: ZINE_PAGES.faq },
  { id: "contact", label: m.nav_contact, page: ZINE_PAGES.contact },
] as const satisfies ReadonlyArray<NavItem>;

/**
 * The "Riso Club Zine" design: a light, two-ink risograph club zine with
 * duotone photos, tape, torn paper and courses pinned up as schedule notes.
 *
 * @internal Presentational; the `/designs/zine` route feeds it.
 */
export function ZineView(props: ZineViewProps) {
  const venue = props.courses[0]?.venue ?? null;
  return (
    <div className="zine min-h-dvh overflow-x-clip">
      <ZineHeader />
      <main>
        <ZineHero />
        <ZineTagline />
        <ZineCourses courses={props.courses} locale={props.locale} />
        <ZineTraining />
        <ZineBabies />
        <ZineBringAndVenue venue={venue} />
        <ZineCommunity />
        <ZineAbout />
        <ZinePersonalTraining />
        <ZineFaq />
        <ZineTerms />
        <ZineContact />
      </main>
      <ZineFooter />
    </div>
  );
}

function ZineHeader() {
  return (
    <header className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
      <div className="flex items-center justify-between gap-3">
        <a
          className="font-display text-[1.7rem] leading-none uppercase sm:text-4xl"
          href={anchorHref("top")}
        >
          <Overprint text={m.app_name()} tone="blue" />
        </a>
        <div className="flex items-center gap-1 sm:gap-3">
          <Link
            className="zine-mono px-2 py-2 text-xs underline decoration-(--zine-pink) decoration-2 underline-offset-4 hover:bg-(--zine-pink-soft)"
            to="/designs"
          >
            {m.design_zine_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
      <nav aria-label={m.design_zine_contents()} className="mt-4">
        <ul className="zine-scatter -mx-4 flex gap-2.5 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {navItems.map((item) => (
            <li className="shrink-0" key={item.id}>
              <a
                className="flex min-h-10 items-center gap-2 border-2 border-(--zine-ink) bg-(--zine-card) px-3 font-display text-lg uppercase hover:bg-(--zine-pink)"
                href={anchorHref(item.id)}
              >
                <span
                  aria-hidden="true"
                  className="zine-mono text-[0.7rem] font-bold text-(--zine-blue) not-italic"
                >
                  {String(item.page).padStart(2, "0")}
                </span>
                {item.label()}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

function ZineHero() {
  return (
    <section
      className="mx-auto grid max-w-6xl gap-14 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-10 lg:pt-14"
      id="top"
    >
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="zine-mono -rotate-2 bg-(--zine-tape) px-3 py-1 text-xs font-bold tracking-widest uppercase">
            {m.hero_kicker()}
          </p>
          <p className="zine-mono text-xs tracking-widest text-(--zine-blue) uppercase">
            {m.design_zine_issue()}
          </p>
        </div>
        <h1 className="mt-6 font-display text-[clamp(3.3rem,15vw,9.5rem)] leading-[0.8] uppercase">
          <Overprint text={m.hero_title()} tone="blue" />
        </h1>
        <p className="mt-7 max-w-lg text-lg leading-relaxed">{m.hero_body()}</p>
        <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-5">
          <a
            className="zine-offset-blue inline-flex min-h-13 items-center bg-(--zine-pink) px-7 font-display text-2xl text-(--zine-ink) uppercase transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[2px_2px_0_var(--zine-blue)] sm:text-3xl"
            href={anchorHref("courses")}
          >
            {m.hero_cta()}
          </a>
          <a
            className="zine-marker text-lg text-(--zine-blue) underline decoration-(--zine-pink) decoration-4 underline-offset-[6px] hover:decoration-(--zine-blue)"
            href={anchorHref("training")}
          >
            {m.hero_cta_secondary()}
          </a>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[19rem] sm:max-w-sm lg:max-w-md">
        <div className="relative rotate-2 bg-(--zine-card) p-3 pb-16 shadow-[0_2px_0_rgb(42_22_80/0.08)]">
          <Tape className="zine-tape--pink -top-3 left-4 -rotate-6" />
          <Tape className="-top-2 right-3 rotate-[14deg]" />
          <ZinePhoto className="zine-torn aspect-[4/5]" eager photo={photos.kickBag} tone="duo" />
          <p className="zine-marker absolute bottom-4 left-5 -rotate-2 text-2xl text-(--zine-blue)">
            {m.design_zine_come_as_you_are()}
          </p>
        </div>
        <ZineArrow className="absolute bottom-0 -left-6 h-16 w-20 -scale-x-100 rotate-[150deg] text-(--zine-pink) sm:-left-20 sm:h-20 sm:w-24" />
        <BabiesSticker />
        <ZineStar className="absolute top-1/2 -right-3 size-9 text-(--zine-blue) sm:-right-6" />
      </div>
    </section>
  );
}

/** A spinning round sticker, slapped on the hero photo. */
function BabiesSticker() {
  return (
    <div aria-hidden="true" className="absolute -top-10 -right-4 size-32 sm:-right-10 sm:size-40">
      <svg className="zine-spin size-full" viewBox="0 0 200 200">
        <defs>
          <path d="M100,100 m-70,0 a70,70 0 1,1 140,0 a70,70 0 1,1 -140,0" id="zine-sticker-ring" />
        </defs>
        <circle cx="100" cy="100" fill="var(--zine-pink)" r="97" />
        <circle
          cx="100"
          cy="100"
          fill="none"
          r="88"
          stroke="var(--zine-ink)"
          strokeDasharray="3 6"
          strokeWidth="2"
        />
        <text
          className="font-display uppercase"
          fill="var(--zine-ink)"
          fontSize="25"
          letterSpacing="1"
        >
          <textPath href="#zine-sticker-ring" lengthAdjust="spacing" textLength="436">
            {m.design_zine_sticker_ring()}
          </textPath>
        </text>
      </svg>
      <ZineHeart className="absolute inset-0 m-auto size-12 text-(--zine-blue) sm:size-14" />
    </div>
  );
}

const MARQUEE_COPIES = 6;

/** Her caption, as a pinked pink ribbon scrolling across the page. */
function ZineTagline() {
  return (
    <div className="py-8">
      <div className="-mx-[5%] -rotate-2">
        <div className="zine-zigzag overflow-hidden bg-(--zine-pink) py-7">
          <p className="zine-marquee">
            {Array.from({ length: MARQUEE_COPIES }, (_, copy) => (
              <span
                aria-hidden={copy > 0}
                className="flex shrink-0 items-center gap-6 pr-6 font-display text-5xl whitespace-nowrap text-(--zine-ink) uppercase sm:text-7xl"
                key={copy}
              >
                {m.tagline_show_them()}
                <ZineStar className="size-8 text-(--zine-blue) sm:size-11" />
              </span>
            ))}
          </p>
        </div>
      </div>
      <p className="zine-marker mx-auto mt-10 max-w-2xl px-6 text-center text-2xl leading-snug text-(--zine-blue) sm:text-3xl">
        {m.tagline_body()}
      </p>
    </div>
  );
}

function ZineCourses(props: ZineViewProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" id="courses">
      <SectionHeading page={ZINE_PAGES.courses} title={m.courses_title()}>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed">{m.courses_intro()}</p>
        <p className="absolute top-2 right-0 hidden rotate-6 lg:block">
          <span className="zine-marker relative block px-6 py-4 text-3xl text-(--zine-blue)">
            {m.design_zine_join_us()}
            <ZineCircle className="absolute inset-0 size-full text-(--zine-pink)" />
          </span>
        </p>
      </SectionHeading>
      {props.courses.length === 0 ? (
        <p className="zine-marker mt-10 text-2xl text-(--zine-blue)">{m.courses_empty()}</p>
      ) : (
        <ul className="zine-board mt-14 grid gap-12 md:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {props.courses.map((course) => (
            <li className="zine-wiggle" key={course.id}>
              <ZineCourseCard course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
