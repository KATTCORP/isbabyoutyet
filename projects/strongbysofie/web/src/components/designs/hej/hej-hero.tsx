import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { BookLink } from "@/components/book-link";
import { startDayAndMonth } from "@/components/designs/hej/hej-format";
import { HejPhoto, HejScallop } from "@/components/designs/hej/hej-ui";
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
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** How wide the hero photo is shown, so the browser fetches that size and no larger. */
const HERO_PHOTO_SIZES = "(min-width: 64rem) 28rem, (min-width: 48rem) 36vw, 53vw";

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
    <header className="hej-wrap flex items-center justify-between gap-3 pt-3 sm:pt-6">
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

type HejQuickRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The same colours as the course cards further down: butter for mums, pink for the women's class. */
const rowColour = {
  mammatraning: "",
  tjejtraning: "hej-quick__row--pink",
} as const satisfies Record<CourseKind, string>;

/** One open course as a ticket you press: start day in a disc, title, days and from-price. */
function HejQuickRow(props: HejQuickRowProps) {
  const start = startDayAndMonth(props.course, props.locale);
  const from = lowestPrice(props.course);
  return (
    <BookLink
      ariaLabel={null}
      className={`hej-quick__row ${rowColour[props.course.kind]}`}
      course={props.course}
    >
      <span aria-hidden="true" className="hej-quick__date">
        <span className="hej-quick__day">{start.day}</span>
        <span className="hej-quick__month">{start.month}</span>
      </span>
      <span className="hej-quick__text">
        <span className="hej-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="sr-only">
          {m.course_starts({ date: courseStartShort(props.course, props.locale) })}
        </span>
        <span className="hej-quick__meta">
          <span>{courseDaysShort(props.course, props.locale)}</span>
          {from === null ? null : (
            <span>{m.quick_book_from_price({ price: priceLabel(from, props.locale) })}</span>
          )}
        </span>
      </span>
      <span aria-hidden="true" className="hej-quick__go" />
    </BookLink>
  );
}

type HejQuickBookProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/** Every course you can book right now, in the first screen, each row straight to booking. */
function HejQuickBook(props: HejQuickBookProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="hej-quick">
      <p aria-hidden="true" className="hej-quick__label">
        {m.quick_book_label()}
      </p>
      <ul className="hej-quick__list">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <HejQuickRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="hej-link mt-3 inline-flex min-h-11 items-center" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type HejHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * The cover of the book: a coral page, a greeting, the promise set big, and
 * a little pile of stickers: a mum grinning behind her gloves, the babies at
 * the tyres in a pill, and "babies welcome" on top. Under it every course
 * you can book as a row of tickets. On a phone all of that is one screen:
 * the pile takes whatever height the rest leaves over and scales with it, so
 * no face is ever cropped, and the longer hello waits under the tickets.
 */
export function HejHero(props: HejHeroProps) {
  const listed = quickBook(props.courses);
  return (
    <div className="bg-(--hej-coral) pb-14 lg:pb-24" id="top">
      <HejHeader />
      <section className="hej-wrap hej-hero pt-3 sm:pt-10 lg:pt-14">
        <div className="hej-hero__fold">
          <div className="hej-hero__head">
            <p className="hej-sticker [--hej-sticker:var(--hej-butter)]">{m.design_hej_hello()}</p>
            <h1 className="hej-display hej-hero-title mt-2.5 sm:mt-4 lg:mt-6">{m.hero_title()}</h1>
          </div>
          <div className="hej-hero__photo">
            <HejPhoto
              className="hej-hero__mum hej-shape--soft"
              eager={HERO_PHOTO_SIZES}
              imgClassName="object-top"
              photo={photos.glovesGrin}
            />
            <HejPhoto
              className="hej-hero__babies hej-shape--pill [--hej-shadow:var(--hej-pink)]"
              eager={false}
              imgClassName="origin-[54%_44%] scale-125 object-[50%_45%]"
              photo={photos.tyreBabiesWide}
            />
            <HejScallop className="" label={m.design_hej_sticker_babies()} />
          </div>
          <div className="hej-hero__book">
            {listed.courses.length === 0 ? (
              <a className="hej-btn hej-btn--arrow max-sm:w-full" href="#courses">
                {m.hero_cta()}
              </a>
            ) : (
              <HejQuickBook listed={listed} locale={props.locale} />
            )}
          </div>
        </div>
        <div className="hej-hero__body">
          <p className="hej-lede">{m.design_hej_hero_lede()}</p>
          <a className="hej-link mt-3 inline-flex min-h-11 items-center lg:mt-4" href="#training">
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
