import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { BookLink } from "@/components/book-link";
import { BloomCourseCard } from "@/components/designs/bloom/bloom-course-card";
import { BloomArchMark, BloomArrow } from "@/components/designs/bloom/bloom-ornaments";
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
import { BloomArch } from "@/components/designs/bloom/bloom-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { courseStartDate, localized, lowestPrice, priceLabel } from "@/lib/course-format";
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

/** The page's column: wide enough for display type, with phone-safe gutters. */
const COLUMN = "mx-auto max-w-[84rem] px-5 sm:px-8";

/**
 * "Soft Strength": the gentlest page of the set, with a spine. Oat paper
 * and whole fields of terracotta, plum and apricot; one shape, the arch, at
 * doorway scale; a soft serif set big. Reassurance first, then her tagline
 * as a statement, then the courses. The only motion is the hero photo
 * settling into its arch, and it stops under `prefers-reduced-motion`.
 *
 * @internal Presentational; the `/designs/bloom` route feeds it.
 */
export function BloomView(props: BloomViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="bloom min-h-dvh overflow-x-clip">
      <BloomHeader />
      <main>
        <BloomHero courses={props.courses} locale={props.locale} />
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
    <header
      className={`flex flex-wrap items-center gap-x-4 pt-2 sm:pt-5 lg:flex-nowrap lg:gap-x-8 ${COLUMN}`}
    >
      <a className="mr-auto flex min-h-11 items-center gap-2.5 text-(--bloom-plum)" href="#top">
        <BloomArchMark className="h-6 w-[1.1rem] shrink-0 text-(--bloom-terracotta) sm:h-7 sm:w-5" />
        <span className="bloom-display text-[1.6rem] sm:text-[1.9rem]">{m.app_name()}</span>
      </a>
      <nav
        aria-label={m.design_bloom_nav_label()}
        className="bloom-nav order-last w-full lg:order-none lg:w-auto"
      >
        <ul className="-mx-5 flex overflow-x-auto px-2 sm:-mx-3 sm:px-0 lg:mx-0">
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
      <div className="flex items-center gap-1">
        <Link
          className="hidden min-h-11 items-center px-2 text-sm font-bold text-(--bloom-muted) hover:text-(--bloom-plum) sm:inline-flex"
          to="/designs"
        >
          {m.design_bloom_back()}
        </Link>
        <LocaleSwitcher />
      </div>
    </header>
  );
}

function byStartDate(a: PublicCourse, b: PublicCourse) {
  return a.startDate.localeCompare(b.startDate);
}

function openCourses(courses: ReadonlyArray<PublicCourse>) {
  return courses.filter((course) => course.status === "open").toSorted(byStartDate);
}

/**
 * The course the hero offers: the next open postnatal course, since the
 * hero speaks to mums ("bring your baby"), else the next open course of any
 * kind.
 */
function featuredCourse(courses: ReadonlyArray<PublicCourse>) {
  const open = openCourses(courses);
  return open.find((course) => course.kind === "mammatraning") ?? open[0] ?? null;
}

/** Bookable courses first, soonest first; full and finished ones after, as they came. */
function bookableFirst(courses: ReadonlyArray<PublicCourse>) {
  return [...openCourses(courses), ...courses.filter((course) => course.status !== "open")];
}

const ticks = [
  m.design_bloom_promise_babies_title,
  m.design_bloom_tick_beginner,
  m.design_bloom_promise_adapted_title,
] as const satisfies ReadonlyArray<() => string>;

/**
 * First screen: a mum and her baby in an arch as tall as the screen, the
 * headline laid over its edge, three reassurances, one button and the next
 * course to start.
 */
function BloomHero(props: BloomViewProps) {
  const featured = featuredCourse(props.courses);
  return (
    <section
      className={`scroll-mt-4 pt-2 pb-16 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8 lg:pt-6 lg:pb-24 ${COLUMN}`}
      id="top"
    >
      <div className="bloom-hero__figure bloom-echo lg:col-span-6 lg:col-start-7 lg:row-start-1">
        <BloomArch className="[--focus:42%_45%]" eager photo={photos.babyBright} />
      </div>
      <div className="bloom-hero__copy relative z-10 flex flex-col lg:col-span-6 lg:col-start-1 lg:row-start-1">
        <h1 className="bloom-display bloom-hero__title -mt-[0.5em] pb-[0.1em] whitespace-nowrap text-(--bloom-plum) lg:mt-0">
          <span className="block">{m.design_bloom_hero_title_lead()}</span>{" "}
          <em className="block">
            <span className="bloom-underline">{m.design_bloom_hero_title_em()}</span>
          </em>
        </h1>
        <p className="bloom-italic mt-4 text-[1.25rem] leading-tight text-balance text-(--bloom-terracotta) sm:text-[1.75rem] lg:mt-9">
          {m.design_bloom_hero_eyebrow()}
        </p>
        <p className="order-last mt-8 text-lg leading-relaxed max-lg:max-w-[34rem] lg:order-none lg:mt-4 lg:text-xl">
          {m.hero_body()}
        </p>
        <ul className="bloom-ticks mt-4 lg:mt-6">
          {ticks.map((tick) => (
            <li key={tick()}>{tick()}</li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4 lg:mt-8">
          {featured === null ? (
            <a className="bloom-button bloom-button--plum" href="#courses">
              {m.hero_cta()}
              <BloomArrow className="size-5" />
            </a>
          ) : (
            <BloomHeroBooking course={featured} locale={props.locale} />
          )}
        </div>
      </div>
    </section>
  );
}

type BloomHeroBookingProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The button books the featured course; the note beside it says which one and leads to them all. */
function BloomHeroBooking(props: BloomHeroBookingProps) {
  const from = lowestPrice(props.course);
  return (
    <>
      <BookLink ariaLabel={null} className="bloom-button bloom-button--plum" course={props.course}>
        {m.hero_cta()}
        <BloomArrow className="size-5" />
      </BookLink>
      <a className="bloom-teaser" href="#courses">
        <span className="block text-[0.95rem] font-extrabold text-(--bloom-terracotta)">
          {m.design_bloom_next_label()}
        </span>
        <span className="bloom-teaser__title bloom-display block text-[1.5rem] leading-[1.15] text-(--bloom-plum)">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="bloom-dots block font-bold">
          <span>{courseStartDate(props.course, props.locale)}</span>
          {from === null ? null : (
            <span>{m.design_bloom_from_price({ price: priceLabel(from, props.locale) })}</span>
          )}
        </span>
      </a>
    </>
  );
}

type Reassurance = {
  readonly body: () => string;
  readonly title: () => string;
};

const promises = [
  { body: m.design_bloom_promise_come_body, title: m.design_bloom_promise_come_title },
  { body: m.design_bloom_promise_babies_body, title: m.design_bloom_promise_babies_title },
  { body: m.design_bloom_promise_adapted_body, title: m.design_bloom_promise_adapted_title },
  { body: m.design_bloom_promise_strong_body, title: m.design_bloom_promise_strong_title },
] as const satisfies ReadonlyArray<Reassurance>;

/** What a new mum wants to know before anything else, said as four plain promises. */
function BloomPromises() {
  return (
    <section className={`pt-4 pb-20 lg:grid lg:grid-cols-12 lg:gap-x-8 lg:pt-8 lg:pb-28 ${COLUMN}`}>
      <div className="lg:col-span-7">
        <h2 className="bloom-italic text-[1.6rem] leading-tight text-(--bloom-terracotta) sm:text-[2rem]">
          {m.design_bloom_promises_title()}
        </h2>
        <ul className="bloom-lines mt-6">
          {promises.map((promise) => (
            <li className="py-7 sm:py-9" key={promise.title()}>
              <h3 className="bloom-display text-[clamp(2.6rem,10.5vw,4.75rem)] leading-[1.02] text-(--bloom-plum)">
                <span className="bloom-underline">{promise.title()}</span>
              </h3>
              <p className="mt-4 max-w-[35rem] text-lg leading-relaxed sm:text-xl">
                {promise.body()}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div className="bloom-echo mt-12 ml-auto w-[78%] max-w-[24rem] [--arch-aspect:0.64] [--echo:var(--bloom-blush)] lg:sticky lg:top-10 lg:col-span-4 lg:col-start-9 lg:mt-20 lg:w-full lg:max-w-none lg:self-start">
        <BloomArch className="[--focus:45%_40%]" eager={false} photo={photos.babyLaugh} />
      </div>
    </section>
  );
}

/** Her caption, as the page's one loud sentence: cream on terracotta, behind a doorway. */
function BloomTagline() {
  return (
    <section>
      <div className="bloom-dome bloom-field--terracotta">
        <div className={`bloom-dome__inner pb-24 text-center lg:pb-32 ${COLUMN}`}>
          <h2 className="bloom-display mx-auto text-[clamp(4rem,20.5vw,11.5rem)] leading-[0.86] text-balance">
            <em>{m.tagline_show_them()}</em>
          </h2>
          <p className="mx-auto mt-9 max-w-[30rem] text-xl leading-relaxed lg:text-2xl">
            {m.tagline_body()}
          </p>
        </div>
      </div>
    </section>
  );
}

function BloomCourses(props: BloomViewProps) {
  return (
    <section className={`scroll-mt-4 py-20 lg:py-28 ${COLUMN}`} id="courses">
      <div className="lg:grid lg:grid-cols-12 lg:items-end lg:gap-x-8">
        <h2 className="bloom-display bloom-title text-(--bloom-plum) lg:col-span-7">
          {m.courses_title()}
        </h2>
        <p className="mt-6 max-w-[35rem] text-lg leading-relaxed lg:col-span-5 lg:mt-0 lg:pb-2 lg:text-xl">
          {m.courses_intro()}
        </p>
      </div>
      {props.courses.length === 0 ? (
        <p className="bloom-field--oat mt-12 max-w-2xl rounded-[1.75rem] px-7 py-8 text-xl leading-relaxed">
          {m.courses_empty()}{" "}
          <a className="bloom-link" href={INSTAGRAM_URL}>
            {m.contact_instagram_label()}
          </a>
        </p>
      ) : (
        <ul className="bloom-courses mt-12 lg:mt-16">
          {bookableFirst(props.courses).map((course) => (
            <li key={course.id}>
              <BloomCourseCard course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
