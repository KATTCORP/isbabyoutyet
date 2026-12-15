import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { startDateDisc } from "@/components/designs/nest/nest-courses";
import { NestIcon, NestPhoto } from "@/components/designs/nest/nest-ui";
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
const HERO_PHOTO_SIZES = "(min-width: 48rem) 56vw, 82vw";

type NestHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type QuickRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** One open round as a cream pill you tap: date roundel, title, days and from-price. */
function QuickRow(props: QuickRowProps) {
  const disc = startDateDisc(props.course, props.locale);
  const price = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="nest-quick__row" course={props.course}>
      <span aria-hidden="true" className="nest-quick__date">
        <span className="nest-quick__day">{disc.day}</span>
        <span className="nest-quick__month">{disc.month}</span>
      </span>
      <span className="min-w-0">
        <span className="nest-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="sr-only">
          {m.course_starts({ date: courseStartShort(props.course, props.locale) })}
        </span>
        <span className="nest-quick__meta">
          <span>{courseDaysShort(props.course, props.locale)}</span>
          {price === null ? null : (
            <span className="nest-quick__price">
              {m.quick_book_from_price({ price: priceLabel(price, props.locale) })}
            </span>
          )}
        </span>
      </span>
      <span aria-hidden="true" className="nest-quick__go">
        <NestIcon className="size-5" name="arrow" />
      </span>
    </BookLink>
  );
}

type QuickBookListProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/** Every round you can book right now, each row straight to booking. */
function QuickBookList(props: QuickBookListProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="nest-quick">
      <p aria-hidden="true" className="nest-quick__label">
        {m.quick_book_label()}
      </p>
      <ul className="nest-quick__list">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="nest-quick__more" href="#courses">
          {m.quick_book_more()}
          <NestIcon className="size-4" name="arrow" />
        </a>
      ) : null}
    </nav>
  );
}

/**
 * The first screen: deep green, cream type, and one giant photo disc that
 * runs off the edge: two mums on the mat, a focus mitt, and the baby who
 * grabs it. Who it is for, that babies come along and every round
 * you can book, before any scrolling: on a phone the disc takes whatever
 * height the headline and the list leave over. The longer hello and the
 * first-timer's path wait right under the list.
 */
export function NestHero(props: NestHeroProps) {
  const listed = quickBook(props.courses);
  return (
    <section className="nest-hero nest-dark" id="top">
      <div className="nest-hero__inner">
        <div className="nest-hero__fold">
          <div className="nest-hero__copy">
            <p className="flex items-center gap-2 text-base font-semibold text-(--nest-peach) sm:text-lg">
              <NestIcon className="size-5" name="glove" />
              {m.hero_kicker()}
            </p>
            <h1 className="nest-display nest-hero__title mt-2 lg:mt-5">{m.hero_title()}</h1>
            <div className="mt-4 lg:mt-8">
              {listed.courses.length === 0 ? (
                <a className="nest-button nest-button--peach max-sm:w-full" href="#courses">
                  {m.design_nest_step_book_cta()}
                  <NestIcon className="size-5" name="arrow" />
                </a>
              ) : (
                <QuickBookList listed={listed} locale={props.locale} />
              )}
            </div>
          </div>

          <div className="nest-hero__art">
            <span aria-hidden="true" className="nest-hero__disc" />
            <NestPhoto
              className="nest-hero__photo"
              eager={HERO_PHOTO_SIZES}
              imageClassName="object-[50%_8%] lg:object-[50%_42%]"
              photo={photos.padsAndBaby}
            />
            <p className="nest-sticker nest-hero__sticker">{m.babies_title()}</p>
          </div>
        </div>

        <div className="nest-hero__more">
          <p className="max-w-[33rem] text-(--nest-cream) lg:text-xl">
            {m.design_nest_hero_lead()}
          </p>
          <a className="nest-hero__first-time" href="#first-time">
            {m.design_nest_hero_cta_first_time()}
            <NestIcon className="size-5" name="arrow" />
          </a>
        </div>
      </div>
    </section>
  );
}

/** Sofie's line, on a full field of peach. */
export function NestTagline() {
  return (
    <section className="relative overflow-clip bg-(--nest-peach) text-(--nest-ink)">
      <span
        aria-hidden="true"
        className="absolute -right-[18vw] -bottom-[30vw] aspect-square w-[70vw] rounded-full bg-(--nest-peach-deep) lg:-right-[6vw] lg:-bottom-[26vw] lg:w-[48vw]"
      />
      <div className="relative mx-auto max-w-[82rem] px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        <h2 className="nest-display max-w-[12ch] text-[clamp(3.5rem,17vw,9.5rem)]">
          {m.tagline_show_them()}
        </h2>
        <p className="mt-6 max-w-[26rem] text-xl font-medium sm:text-2xl lg:mt-8">
          {m.tagline_body()}
        </p>
      </div>
    </section>
  );
}
