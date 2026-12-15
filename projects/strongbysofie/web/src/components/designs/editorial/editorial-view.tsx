import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { CourseContents, CourseFeature } from "@/components/designs/editorial/course-feature";
import { ArrowIcon, EditorialPhoto } from "@/components/designs/editorial/editorial-photo";
import { issueNumber, wrap } from "@/components/designs/editorial/layout";
import {
  Babies,
  Colophon,
  Community,
  Contact,
  Faq,
  GoodToKnow,
  Tagline,
  Terms,
  Training,
  sectionIds,
} from "@/components/designs/editorial/spreads";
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
import { PhotoImage } from "@/components/photo-image";

/** How wide the hero photo is shown, so the browser fetches that size and no larger. */
const HERO_PHOTO_SIZES = "(min-width: 64rem) 44vw, 100vw";

type NavItem = { readonly id: string; readonly label: () => string };

const navItems: ReadonlyArray<NavItem> = [
  { id: sectionIds.courses, label: m.nav_courses },
  { id: sectionIds.training, label: m.nav_training },
  { id: sectionIds.about, label: m.nav_about },
  { id: sectionIds.faq, label: m.nav_faq },
  { id: sectionIds.contact, label: m.nav_contact },
];

/** The quieter cover lines: what a new mum wants to hear before she reads on. */
const coverLines: ReadonlyArray<() => string> = [
  m.design_editorial_cover_postpartum,
  m.design_editorial_cover_beginner,
  m.design_editorial_cover_come,
];

/** The cheapest open course, for the cover sticker. */
function cheapestOpenPrice(courses: ReadonlyArray<PublicCourse>) {
  return courses
    .filter((course) => course.status === "open")
    .map((course) => lowestPrice(course))
    .reduce<number | null>(
      (lowest, price) => (price !== null && (lowest === null || price < lowest) ? price : lowest),
      null,
    );
}

/**
 * The `editorial` design: Strong by Sofie as a magazine whose cover story is
 * the new mum reading it.
 * @internal Exported for tests; the route renders it with loader data.
 */
export function EditorialView(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <div className="ed">
      <Masthead />
      <main>
        <Cover courses={props.courses} locale={props.locale} />
        {/* Below the cover on phones and tablets, where the cover is the whole first screen. */}
        <div className={`${wrap} lg:hidden`}>
          <SectionNav />
        </div>
        {/* One spread: the editor's letter on the left page, the contents on the right. */}
        <div className="overflow-x-clip border-(--plum) lg:border-t-2">
          <div className={`${wrap} lg:grid lg:grid-cols-12`}>
            <Letter />
            <Contents courses={props.courses} locale={props.locale} />
          </div>
        </div>
        {props.courses.map((course, index) => (
          <CourseFeature
            courses={props.courses}
            index={index}
            key={course.id}
            locale={props.locale}
          />
        ))}
        <Babies />
        <Tagline />
        <Training />
        <GoodToKnow />
        <Community />
        <Faq />
        <Terms />
        <Contact />
      </main>
      <Colophon />
    </div>
  );
}

/**
 * The masthead. With room it is the full nameplate over the contents bar; on
 * phones and tablets it is one line, because there the cover photo below is
 * the whole first screen and the contents bar follows it.
 */
function Masthead() {
  return (
    <header>
      <div className="border-b border-(--ed-rule)">
        <div className={`${wrap} flex min-h-11 items-center justify-between gap-4`}>
          <p className="ed-caption truncate max-lg:hidden">{m.design_editorial_issue()}</p>
          <p className="ed-display text-[1.45rem] leading-none whitespace-nowrap text-(--plum) lg:hidden">
            {m.app_name()}
          </p>
          <p className="ed-label hidden text-sm lg:block">{m.hero_kicker()}</p>
          <div className="flex items-center gap-1 sm:gap-4">
            <a
              className="ed-caption ed-link inline-flex min-h-11 items-center whitespace-nowrap max-sm:hidden"
              href="/designs"
            >
              {m.design_editorial_back()}
            </a>
            <LocaleSwitcher />
          </div>
        </div>
      </div>
      <div className={`${wrap} max-lg:hidden`}>
        <p className="ed-display pt-3 pb-5 text-center text-[clamp(5rem,min(11.5vw,17svh),11.5rem)] leading-[0.92] tracking-[-0.04em] text-(--plum)">
          {m.app_name()}
        </p>
        <SectionNav />
      </div>
    </header>
  );
}

/** The contents bar: numbered jumps to the spreads. Rendered once per layout, only one ever shows. */
function SectionNav() {
  return (
    <nav
      aria-label={m.design_editorial_nav_label()}
      className="ed-nav -mx-5 overflow-x-auto border-y-2 border-(--plum) px-5 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max items-center justify-between gap-6 sm:justify-center sm:gap-12">
        {navItems.map((item, index) => (
          <li key={item.id}>
            <a
              className="ed-label group inline-flex min-h-11 items-center gap-2 text-sm hover:text-(--plum) sm:text-base"
              href={`#${item.id}`}
            >
              <span
                aria-hidden="true"
                className="ed-numeral text-base tracking-normal text-(--plum) normal-case sm:text-lg"
              >
                {issueNumber(index)}
              </span>
              <span className="group-hover:underline">{item.label()}</span>
            </a>
          </li>
        ))}
        <li className="sm:hidden">
          <a className="ed-caption ed-link inline-flex min-h-11 items-center" href="/designs">
            {m.design_editorial_back()}
          </a>
        </li>
      </ul>
    </nav>
  );
}

/**
 * The cover. Sofie's photo is a tall one: laughing mums at the top, their
 * babies pulling themselves up on two tractor tyres in the middle, and a
 * third of empty blue mat at the foot. So the type is set on the picture the
 * way a printed cover does it.
 *
 * On phones and tablets the photo is the whole first screen: the headline
 * and the courses open for booking sit on the mat, "babies welcome" on the
 * wall beside the mums. With room it is a tall page on the right, bleeding
 * off the edge, with the cover lines on the mat and the headline and the
 * courses beside it on paper. The geometry lives in `.ed-cover` (CSS).
 */
function Cover(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  const fromPrice = cheapestOpenPrice(props.courses);
  const listed = quickBook(props.courses);
  return (
    <section
      aria-labelledby="ed-cover-title"
      className="ed-cover relative isolate overflow-hidden"
      id={sectionIds.cover}
    >
      <div className="ed-cover__plate">
        <PhotoImage
          className="ed-cover__photo"
          eager={HERO_PHOTO_SIZES}
          photo={photos.tyreBabies}
          style={null}
        />
        {fromPrice === null ? null : (
          <p className="ed-sticker absolute flex -rotate-12 flex-col items-center justify-center rounded-full bg-(--blush) text-center text-(--ink) shadow-lg lg:top-10 lg:left-[3%] lg:size-28 xl:size-36 2xl:size-40">
            <span className="ed-label ed-sticker__from lg:text-xs xl:text-sm">
              {m.design_editorial_from()}
            </span>
            <span className="ed-numeral ed-sticker__price lg:mt-1 lg:text-[1.75rem] lg:leading-[0.9] xl:text-4xl xl:leading-[0.9] 2xl:text-[2.75rem] 2xl:leading-[0.9]">
              {priceLabel(fromPrice, props.locale)}
            </span>
          </p>
        )}
        <ul className="ed-cover__lines">
          <li className="-rotate-2">
            <span className="ed-strip ed-strip-loud ed-label ed-cover__shout">
              {m.design_editorial_cover_babies()}
            </span>
          </li>
          {coverLines.map((line) => (
            <li className="hidden xl:list-item" key={line()}>
              <span className="ed-strip ed-serif text-xl italic">{line()}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className={`${wrap} relative lg:grid lg:min-h-[min(61.1vw,58.33rem)] lg:grid-cols-12`}>
        <div className="flex min-w-0 flex-col pb-10 sm:pb-14 lg:col-span-6 lg:justify-between lg:gap-10 lg:py-8">
          <div className="ed-cover__mat">
            <p className="ed-label text-base text-(--plum) max-lg:hidden">
              {m.design_editorial_cover_star()}
            </p>
            <h1
              className="ed-display ed-cover__title lg:mt-3 lg:text-[clamp(4.5rem,min(8.4vw,13.5svh),8.25rem)]"
              id="ed-cover-title"
            >
              {m.hero_title()}
            </h1>
            {listed.courses.length === 0 ? (
              <a
                className="group ed-button ed-label mt-4 flex-none self-start sm:mt-6"
                href={`#${sectionIds.courses}`}
              >
                {m.hero_cta()}
                <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
              </a>
            ) : (
              <CoverLines listed={listed} locale={props.locale} />
            )}
          </div>
          <div className="flex flex-col pt-5 sm:pt-8 lg:pt-0">
            <p className="ed-label text-xs text-(--plum) sm:text-base lg:hidden">
              {m.design_editorial_cover_star()}
            </p>
            <p className="ed-lede mt-2 max-w-[31rem] sm:text-xl lg:mt-0">{m.hero_body()}</p>
            {/* Until the photo is big enough to carry them, the quieter cover lines run here. */}
            <ul className="mt-6 border-t border-(--ed-rule) lg:max-w-[31rem] xl:hidden">
              {coverLines.map((line) => (
                <li
                  className="ed-serif flex items-center gap-3 border-b border-(--ed-rule) py-2.5 text-lg italic"
                  key={line()}
                >
                  <span aria-hidden="true" className="size-2 flex-none rounded-full bg-(--blush)" />
                  {line()}
                </li>
              ))}
            </ul>
            <a
              className="ed-serif ed-link mt-3 inline-flex min-h-11 items-center self-start text-lg italic sm:mt-4"
              href={`#${sectionIds.training}`}
            >
              {m.hero_cta_secondary()}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A small dot between two facts on one line. */
function Dot() {
  return <span aria-hidden="true" className="ed-dot" />;
}

/**
 * This issue's cover lines: every course open for booking, numbered like a
 * contents page, each line one link straight to booking.
 */
function CoverLines(props: { listed: QuickBook; locale: Locale }) {
  return (
    <nav aria-label={m.quick_book_label()} className="mt-1 sm:mt-3 lg:mt-5">
      <p aria-hidden="true" className="-rotate-1">
        <span className="ed-strip ed-strip-loud ed-label text-[0.8125rem] sm:text-base">
          {m.quick_book_label()}
        </span>
      </p>
      <ul className="ed-cover-lines">
        {props.listed.courses.map((course, index) => (
          <li key={course.id}>
            <CoverLine course={course} index={index} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a
          className="ed-caption ed-link inline-flex min-h-11 items-center text-base max-lg:bg-(--ed-paper) max-lg:px-3"
          href={`#${sectionIds.courses}`}
        >
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

function CoverLine(props: { course: PublicCourse; index: number; locale: Locale }) {
  const from = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="ed-cover-line group" course={props.course}>
      <span aria-hidden="true" className="ed-numeral ed-cover-line__no">
        {issueNumber(props.index)}
      </span>
      <span className="min-w-0">
        <span className="ed-serif ed-cover-line__title">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="ed-serif ed-cover-line__when">
          <span className="inline-block">{courseDaysShort(props.course, props.locale)}</span>
          <Dot />
          <span className="inline-block">
            {m.course_starts({ date: courseStartShort(props.course, props.locale) })}
          </span>
          {from === null ? null : (
            <>
              <Dot />
              <span className="inline-block font-bold text-(--plum) not-italic">
                {m.quick_book_from_price({ price: priceLabel(from, props.locale) })}
              </span>
            </>
          )}
        </span>
      </span>
      <span className="ed-label ed-cover-line__go">
        <span className="ed-cover-line__label">{m.course_book()}</span>
        <ArrowIcon className="size-5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </BookLink>
  );
}

/** The editor's letter: the about-Sofie copy, signed. */
function Letter() {
  return (
    <section
      aria-labelledby="ed-letter-title"
      className="relative isolate scroll-mt-4 py-16 sm:py-20 lg:col-span-5 lg:py-28 lg:pr-14"
      id={sectionIds.about}
    >
      {/* Blush paper out to the edge of the screen, whatever the page width. */}
      <span
        aria-hidden="true"
        className="ed-rose absolute inset-y-0 -right-5 -z-10 w-screen sm:-right-8 lg:right-0"
      />
      <div className="flex items-end justify-between gap-5">
        <h2 className="ed-display text-5xl text-(--plum) sm:text-6xl" id="ed-letter-title">
          {m.design_editorial_letter()}
        </h2>
        <EditorialPhoto
          caption={null}
          captionClassName=""
          className="w-32 flex-none sm:w-40"
          frameClassName="ed-arch"
          imageClassName="aspect-[3/4] object-[50%_52%]"
          photo={photos.sofieSelfie}
        />
      </div>
      <p className="ed-serif mt-8 text-2xl font-bold italic sm:text-3xl">{m.about_title()}</p>
      <p className="ed-lede mt-4 text-lg sm:text-xl">{m.about_body()}</p>
      <p className="ed-lede mt-5 text-lg italic sm:text-xl">
        {m.design_editorial_letter_signoff()}
      </p>
      <p aria-hidden="true" className="ed-signature mt-4 mb-5 w-fit">
        {m.design_editorial_signature()}
      </p>
      <p className="ed-caption mt-1 flex items-center gap-3 text-base">
        <span aria-hidden="true" className="h-px w-10 bg-(--plum)" />
        {m.design_editorial_byline()}
      </p>
      <p className="ed-caption mt-8 text-(--ed-ink-soft)">{m.about_placeholder_note()}</p>
    </section>
  );
}

/** The contents page: the upcoming courses, numbered like stories. */
function Contents(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <section
      aria-labelledby="ed-courses-title"
      className="scroll-mt-4 py-16 sm:py-20 lg:col-span-7 lg:py-28 lg:pl-14"
      id={sectionIds.courses}
    >
      <p className="ed-caption text-base text-(--plum)">{m.design_editorial_contents()}</p>
      <h2 className="ed-display mt-3 text-6xl sm:text-7xl xl:text-8xl" id="ed-courses-title">
        {m.courses_title()}
      </h2>
      <p className="ed-lede mt-6 max-w-xl text-lg sm:text-xl">{m.courses_intro()}</p>
      <div className="mt-10">
        {props.courses.length === 0 ? (
          <p className="ed-lede border-y-2 border-(--plum) py-8 text-xl">{m.courses_empty()}</p>
        ) : (
          <CourseContents courses={props.courses} locale={props.locale} />
        )}
      </div>
    </section>
  );
}
