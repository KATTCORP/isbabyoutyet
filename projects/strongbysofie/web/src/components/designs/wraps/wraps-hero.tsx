import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { BookLink } from "@/components/book-link";
import { HeroWrapBehind, HeroWrapFront } from "@/components/designs/wraps/wraps-ribbon";
import { TabHook, WrapsPhoto } from "@/components/designs/wraps/wraps-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { courseStartDate, localized, lowestPrice, priceLabel } from "@/lib/course-format";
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

export function WrapsHeader() {
  return (
    <header className="relative z-40 mx-auto max-w-6xl px-6 pt-3 sm:px-8 sm:pt-5">
      <div className="flex items-center justify-between gap-3">
        <a className="wraps-display rounded-lg py-2 text-[1.7rem] text-(--wr-plum)" href="#top">
          {m.app_name()}
        </a>
        <div className="flex items-center gap-1">
          <nav aria-label={m.design_wraps_nav_label()} className="wraps-nav hidden lg:block">
            <ul className="flex">
              {navItems.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.label()}</a>
                </li>
              ))}
            </ul>
          </nav>
          <Link
            className="hidden min-h-11 items-center rounded-lg px-3 text-base font-semibold text-(--wr-muted) hover:text-(--wr-berry) sm:inline-flex"
            to="/designs"
          >
            {m.design_wraps_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
      {/* On a phone the anchors are one swipeable row under the wordmark. */}
      <nav aria-label={m.design_wraps_nav_label()} className="wraps-nav lg:hidden">
        <ul className="-mx-6 flex overflow-x-auto px-3.5 text-base sm:-mx-8 sm:px-5.5">
          {navItems.map((item) => (
            <li className="shrink-0" key={item.id}>
              <a href={`#${item.id}`}>{item.label()}</a>
            </li>
          ))}
          <li className="shrink-0 sm:hidden">
            <Link className="text-(--wr-muted)" to="/designs">
              {m.design_wraps_back()}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

/** The next course a new mum can book: postnatal first, then anything open. */
function nextCourse(courses: ReadonlyArray<PublicCourse>) {
  const open = courses.filter((course) => course.status === "open");
  return open.find((course) => course.kind === "mammatraning") ?? open[0] ?? null;
}

type TeaserProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The next start on a butter tag, pinned over the corner of the hero photo. */
function NextCourseTeaser(props: TeaserProps) {
  const title = localized(props.course.title, props.locale);
  const from = lowestPrice(props.course);
  return (
    <div className="wraps-tag wraps-tag--butter py-4 pr-4 pl-6 text-(--wr-plum)">
      <p className="text-base leading-tight font-semibold">{m.design_wraps_next_course()}</p>
      <p className="wraps-display mt-1 text-[2.2rem]">
        {courseStartDate(props.course, props.locale)}
      </p>
      <div className="mt-1 flex items-center justify-between gap-4">
        <p className="text-base leading-tight font-semibold">
          {title}
          <br />
          {from === null
            ? null
            : m.design_wraps_from_price({ price: priceLabel(from, props.locale) })}
        </p>
        <BookLink
          ariaLabel={m.design_wraps_book_course({ course: title })}
          className="wraps-tab relative z-10 min-h-12 shrink-0 pl-4 text-[1.45rem]"
          course={props.course}
        >
          {m.course_book()}
          <TabHook />
        </BookLink>
      </div>
    </div>
  );
}

type WrapsHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * Her caption as the headline, and a mum with her baby wrapped by the
 * ribbon: it starts at its thumb loop, goes behind the photo, comes over
 * the corner and hangs down under the crossing bands below. On a phone the
 * photo and the next course come straight after the headline.
 */
export function WrapsHero(props: WrapsHeroProps) {
  const next = nextCourse(props.courses);
  return (
    <section className="wraps-hero relative" id="top">
      <div className="mx-auto grid max-w-6xl gap-x-12 px-6 pt-4 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-x-20 lg:pt-28 lg:pb-14">
        <div className="relative z-30 lg:self-end">
          <p className="text-[1.05rem] font-semibold text-(--wr-plum) sm:text-xl">
            {m.design_wraps_hero_kicker()}
          </p>
          <h1 className="wraps-display wraps-h1 mt-2 lg:mt-4">{m.hero_title()}</h1>
        </div>

        <div className="relative mt-7 w-full max-w-md sm:max-w-lg lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:max-w-none lg:self-center">
          <div className="relative">
            <HeroWrapBehind />
            <WrapsPhoto
              className="wraps-photo--pebble relative z-10 aspect-[5/4] shadow-[0_30px_50px_-34px_rgb(74_19_56/0.6)] sm:aspect-[4/5] [&_img]:object-[40%_50%]"
              eager
              photo={photos.babyBright}
            />
            <HeroWrapFront />
            <p className="wraps-label wraps-band wraps-band--paper absolute top-[1%] -left-2 z-30 -rotate-6 text-[1.45rem] shadow-[0_6px_10px_-5px_rgb(74_19_56/0.45)] lg:-left-8 lg:text-[1.7rem]">
              {m.design_wraps_hero_babies()}
            </p>
          </div>
          {next ? (
            <div className="relative z-30 -mt-10 ml-auto w-[min(100%,21rem)] rotate-1 sm:-mr-20 sm:w-[23rem] lg:-mr-6">
              <NextCourseTeaser course={next} locale={props.locale} />
            </div>
          ) : null}
        </div>

        <div className="relative z-30 mt-8 lg:mt-7 lg:self-start">
          <p className="wraps-measure lg:text-xl">{m.hero_body()}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-8">
            <a className="wraps-tab" href="#courses">
              {m.hero_cta()}
              <TabHook />
            </a>
            <a className="wraps-link inline-flex min-h-11 items-center" href="#training">
              {m.hero_cta_secondary()}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

type Phrase = () => string;

const promises = [
  m.design_wraps_promise_babies,
  m.design_wraps_promise_come,
  m.design_wraps_promise_beginner,
  m.design_wraps_promise_adapted,
] as const satisfies ReadonlyArray<Phrase>;

/** The second band starts halfway through, so a phone shows all four between them. */
const secondBand = [...promises.slice(2), ...promises.slice(0, 2)];

/**
 * What she wants to hear first, printed on the wrap where it crosses itself,
 * the way it does over the back of a hand. The second band repeats the first
 * for the eye only.
 */
export function WrapsPromises() {
  return (
    <div className="wraps-crisscross overflow-x-clip">
      <div className="wraps-band">
        <ul aria-label={m.design_wraps_promises_label()} className="wraps-display wraps-promises">
          {promises.map((promise) => (
            <li key={promise()}>{promise()}</li>
          ))}
        </ul>
      </div>
      <div aria-hidden="true" className="wraps-band">
        <ul className="wraps-display wraps-promises">
          {secondBand.map((promise) => (
            <li key={promise()}>{promise()}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
