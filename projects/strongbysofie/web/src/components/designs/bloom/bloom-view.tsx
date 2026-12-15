import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";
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
import {
  courseDaysShort,
  courseStartShort,
  localized,
  lowestPrice,
  priceLabel,
} from "@/lib/course-format";
import { photos } from "@/lib/photos";
import { quickBook } from "@/lib/quick-book";
import type { QuickBook } from "@/lib/quick-book";
import { INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** How wide the hero photo is shown, so the browser fetches that size and no larger. */
const HERO_PHOTO_SIZES = "(min-width: 64rem) 40vw, 92vw";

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
 * as a statement, then the courses. Sofie's own photos sit in arched
 * windows throughout: a doorway for the hero, an arcade of five for the
 * babies, and her clip of a mums' class looping in one more. The only other
 * motion is the hero photo settling into its arch; both stop under
 * `prefers-reduced-motion`.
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
 * First screen: a mum crawling beside her baby in an arch, the headline laid
 * over its edge, and every course she can book as one big link each. On a
 * phone the arch is low and wide so the list makes the first screen, with
 * the reassurances after it; the longer hello always follows the list. The
 * crop follows the arch's shape (`--focus` on `.bloom-hero__figure`).
 */
function BloomHero(props: BloomViewProps) {
  const listed = quickBook(openCourses(props.courses));
  return (
    <section
      className={`scroll-mt-4 pt-1 pb-16 sm:pt-2 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8 lg:pt-6 lg:pb-24 ${COLUMN}`}
      id="top"
    >
      <div className="bloom-hero__figure bloom-echo lg:col-span-6 lg:col-start-7 lg:row-start-1">
        <BloomArch className="" eager={HERO_PHOTO_SIZES} photo={photos.crawlTogether} />
      </div>
      <div className="bloom-hero__copy relative z-10 flex flex-col lg:col-span-6 lg:col-start-1 lg:row-start-1">
        <h1 className="bloom-display bloom-hero__title -mt-[0.5em] pb-[0.1em] whitespace-nowrap text-(--bloom-plum) lg:mt-0">
          <span className="block">{m.design_bloom_hero_title_lead()}</span>{" "}
          <em className="block">
            <span className="bloom-underline">{m.design_bloom_hero_title_em()}</span>
          </em>
        </h1>
        <p className="bloom-italic bloom-hero__eyebrow text-balance text-(--bloom-terracotta)">
          {m.design_bloom_hero_eyebrow()}
        </p>
        <ul className="bloom-ticks mt-6 max-lg:order-1 lg:mt-7">
          {ticks.map((tick) => (
            <li key={tick()}>{tick()}</li>
          ))}
        </ul>
        {listed.courses.length === 0 ? (
          <div className="mt-5 lg:mt-8">
            <a className="bloom-button bloom-button--plum" href="#courses">
              {m.hero_cta()}
              <BloomArrow className="size-5" />
            </a>
          </div>
        ) : (
          <BloomQuickBook listed={listed} locale={props.locale} />
        )}
        <p className="order-2 mt-6 text-lg leading-relaxed max-lg:max-w-[34rem] lg:mt-7 lg:text-xl">
          {m.hero_body()}
        </p>
      </div>
    </section>
  );
}

const bookKindClass = {
  mammatraning: "bloom-book--mammatraning",
  tjejtraning: "bloom-book--tjejtraning",
} as const satisfies Record<CourseKind, string>;

type BloomQuickBookProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/**
 * The courses open for booking, each one a doorway on its side: the whole
 * row is the link, in the colour its course card wears further down.
 */
function BloomQuickBook(props: BloomQuickBookProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="bloom-quick">
      <p aria-hidden="true" className="bloom-quick__label">
        {m.quick_book_label()}
      </p>
      <ul className="bloom-quick__list">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <BloomBookRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="bloom-link mt-1 inline-flex min-h-11 items-center" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type BloomBookRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function BloomBookRow(props: BloomBookRowProps) {
  const from = lowestPrice(props.course);
  return (
    <BookLink
      ariaLabel={null}
      className={`bloom-book ${bookKindClass[props.course.kind]}`}
      course={props.course}
    >
      <span className="min-w-0">
        <span className="bloom-display bloom-book__title">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="bloom-dots bloom-book__meta">
          <span>{courseDaysShort(props.course, props.locale)}</span>
          <span>{m.course_starts({ date: courseStartShort(props.course, props.locale) })}</span>
          {from === null ? null : (
            <span>{m.quick_book_from_price({ price: priceLabel(from, props.locale) })}</span>
          )}
        </span>
      </span>
      <span className="bloom-book__go">
        <BloomArrow className="size-5" />
      </span>
    </BookLink>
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
        <BloomArch className="[--focus:50%_55%]" eager={false} photo={photos.padsAndBaby} />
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
