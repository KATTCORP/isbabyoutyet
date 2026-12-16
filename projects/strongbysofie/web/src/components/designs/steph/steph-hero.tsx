import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { Arrow, StephPhoto } from "@/components/designs/steph/steph-ui";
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
const HERO_PHOTO_SIZES = "(min-width: 64rem) 30rem, (min-width: 40rem) 36rem, 90vw";

type StephHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type QuickRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** One open round: its name, when it runs and what it costs, and "Boka" at the end of the line. */
function QuickRow(props: QuickRowProps) {
  const price = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="steph-quick__row" course={props.course}>
      <span className="min-w-0">
        <span className="steph-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="steph-quick__meta">
          {[
            courseDaysShort(props.course, props.locale),
            m.course_starts({ date: courseStartShort(props.course, props.locale) }),
            price === null
              ? null
              : m.quick_book_from_price({ price: priceLabel(price, props.locale) }),
          ]
            .filter((part) => part !== null)
            .join(" · ")}
        </span>
      </span>
      <span className="steph-quick__go">
        {m.course_book()}
        <Arrow className="size-5" />
      </span>
    </BookLink>
  );
}

type QuickBookListProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

function QuickBookList(props: QuickBookListProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="steph-quick">
      <p aria-hidden="true" className="steph-label mb-2.5">
        {m.quick_book_label()}
      </p>
      <ul>
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickRow course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a className="steph-link mt-3 inline-flex min-h-11 items-center text-base" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

/**
 * The first screen says three things and stops: the name of the feeling,
 * one sentence on what this is, and the rounds you can book. On a phone the
 * photo waits under the list, so nothing competes with it; on a wide screen
 * it sits quietly beside.
 */
export function StephHero(props: StephHeroProps) {
  const listed = quickBook(props.courses);
  return (
    <section
      className="mx-auto grid max-w-[68rem] gap-10 px-5 pt-6 pb-16 sm:px-8 sm:pt-12 sm:pb-24 lg:grid-cols-[1fr_30rem] lg:items-center lg:gap-20 lg:pt-16"
      id="top"
    >
      <div>
        <h1 className="steph-serif steph-h1">{m.hero_title()}</h1>
        <p className="mt-4 max-w-[30rem] sm:mt-6 sm:text-xl">{m.site_summary()}</p>
        <div className="mt-7 max-w-[32rem] sm:mt-12">
          {listed.courses.length === 0 ? (
            <a className="steph-link inline-flex min-h-11 items-center" href="#courses">
              {m.nav_courses()}
            </a>
          ) : (
            <QuickBookList listed={listed} locale={props.locale} />
          )}
        </div>
      </div>
      <StephPhoto
        className="aspect-[4/5] w-full max-sm:aspect-square sm:max-w-[36rem]"
        eager={HERO_PHOTO_SIZES}
        imageClassName="object-[50%_46%]"
        photo={photos.padsAndBaby}
      />
    </section>
  );
}
