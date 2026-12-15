import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { courseCardId } from "@/components/designs/hej/hej-course-card";
import { nextOpenCourse, startDayAndMonth } from "@/components/designs/hej/hej-format";
import { HejPhoto, HejScallop } from "@/components/designs/hej/hej-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { localized, lowestPrice, priceLabel } from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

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

/** Wordmark, anchors and language. On a phone the anchors fold into one "Meny" pill. */
function HejHeader() {
  return (
    <header className="hej-wrap flex items-center justify-between gap-3 pt-4 sm:pt-6">
      <a className="hej-wordmark" href="#top">
        {m.app_name()}
      </a>
      <nav aria-label={m.design_hej_nav_label()} className="hej-nav hidden lg:block">
        <ul className="flex items-center gap-1">
          {navItems.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`}>{item.label()}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-1.5">
        <Link
          className="hej-link hidden min-h-11 items-center px-2 text-base lg:inline-flex"
          to="/designs"
        >
          {m.design_hej_back()}
        </Link>
        <LocaleSwitcher />
        <details className="hej-menu lg:hidden">
          <summary>{m.design_hej_menu()}</summary>
          <ul>
            {navItems.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`}>{item.label()}</a>
              </li>
            ))}
            <li>
              <Link className="hej-menu__small" to="/designs">
                {m.design_hej_back()}
              </Link>
            </li>
          </ul>
        </details>
      </div>
    </header>
  );
}

type HejNextCourseProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The next open course as a ticket: start day as a big numeral, title and from-price. */
function HejNextCourse(props: HejNextCourseProps) {
  const start = startDayAndMonth(props.course, props.locale);
  const from = lowestPrice(props.course);
  return (
    <a className="hej-next" href={`#${courseCardId(props.course)}`}>
      <span className="hej-next__date">
        <span>
          <span className="hej-next__day">{start.day}</span>
          <span className="hej-next__month">{start.month}</span>
        </span>
      </span>
      <span>
        <span className="hej-next__label">{m.design_hej_next_label()}</span>
        <span className="hej-next__title">{localized(props.course.title, props.locale)}</span>
        {from === null ? null : (
          <span className="hej-next__price">
            {m.design_hej_from_price({ price: priceLabel(from, props.locale) })}
          </span>
        )}
      </span>
    </a>
  );
}

type HejHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * The cover of the book: a coral page, a greeting, the promise set huge, a
 * mum and her baby in a big round frame with the "babies welcome" sticker,
 * the way to book and the next course.
 */
export function HejHero(props: HejHeroProps) {
  const next = nextOpenCourse(props.courses);
  return (
    <div className="bg-(--hej-coral) pb-14 lg:pb-24" id="top">
      <HejHeader />
      <section className="hej-wrap hej-hero pt-6 sm:pt-10 lg:pt-14">
        <div className="hej-hero__head">
          <p className="hej-sticker [--hej-sticker:var(--hej-butter)]">{m.design_hej_hello()}</p>
          <h1 className="hej-display hej-hero-title mt-4 lg:mt-6">{m.hero_title()}</h1>
        </div>
        <div className="hej-hero__photo">
          <HejPhoto
            className="hej-shape--pill"
            eager
            imgClassName="object-[45%_44%] lg:object-[45%_46%]"
            photo={photos.babyHold}
          />
          <HejScallop className="" label={m.design_hej_sticker_babies()} />
        </div>
        <div className="hej-hero__body">
          <p className="hej-lede">{m.design_hej_hero_lede()}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4 lg:mt-7">
            <a className="hej-btn hej-btn--arrow max-sm:w-full" href="#courses">
              {m.hero_cta()}
            </a>
            <a className="hej-link hidden min-h-11 items-center sm:inline-flex" href="#training">
              {m.hero_cta_secondary()}
            </a>
          </div>
          {next === null ? null : (
            <div className="mt-6 lg:mt-8">
              <HejNextCourse course={next} locale={props.locale} />
            </div>
          )}
          <a className="hej-link mt-5 inline-flex min-h-11 items-center sm:hidden" href="#training">
            {m.hero_cta_secondary()}
          </a>
        </div>
      </section>
    </div>
  );
}

const MARQUEE_REPEATS = [0, 1, 2, 3, 4] as const;

/** Her reel caption on a butter band, rolling slowly. The one thing on the page that moves. */
export function HejMarquee() {
  return (
    <div className="hej-marquee">
      <div className="hej-marquee__track">
        <p className="hej-marquee__group">
          <span className="hej-marquee__item">{m.tagline_show_them()}</span>
          {MARQUEE_REPEATS.map((repeat) => (
            <span aria-hidden="true" className="hej-marquee__item" key={repeat}>
              {m.tagline_show_them()}
            </span>
          ))}
        </p>
        <p aria-hidden="true" className="hej-marquee__group">
          <span className="hej-marquee__item">{m.tagline_show_them()}</span>
          {MARQUEE_REPEATS.map((repeat) => (
            <span className="hej-marquee__item" key={repeat}>
              {m.tagline_show_them()}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
