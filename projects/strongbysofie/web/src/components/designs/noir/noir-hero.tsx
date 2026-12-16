import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { NoirIcon, NoirLogo, NoirPhoto } from "@/components/designs/noir/noir-ui";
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
const HERO_PHOTO_SIZES = "(min-width: 64rem) 54vw, 100vw";

type NoirHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type QuickRowProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** One open round: its name, when it runs and what it costs, and a blush "Boka" at the end of the line. */
function QuickRow(props: QuickRowProps) {
  const price = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="noir-quick__row" course={props.course}>
      <span className="min-w-0">
        <span className="noir-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="noir-quick__meta">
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
      <span className="noir-quick__go">
        {m.course_book()}
        <NoirIcon className="size-4" name="arrow" />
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
    <nav aria-label={m.quick_book_label()} className="noir-quick">
      <p aria-hidden="true" className="noir-caps mb-2 text-(--noir-blush)">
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
        <a className="noir-caps noir-link mt-3 inline-flex min-h-11 items-center" href="#courses">
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

/**
 * The mood board's first screen: the stencil wordmark, one line in wide
 * capitals, and Sofie looking over her wrapped fists out of the dark. Where
 * the board has a single button, this has every round you can book. On a
 * phone her eyes are a band across the top and the wordmark overlaps it.
 */
export function NoirHero(props: NoirHeroProps) {
  const listed = quickBook(props.courses);
  return (
    <section className="noir-hero" id="top">
      <NoirPhoto
        className="noir-hero__photo"
        eager={HERO_PHOTO_SIZES}
        imageClassName="object-[50%_60%] lg:object-[50%_66%]"
        photo={photos.sofieWraps}
      />
      <div className="noir-hero__copy">
        <NoirLogo className="noir-hero__logo" />
        <h1 className="noir-hero__title">{m.design_noir_hero_title()}</h1>
        {listed.courses.length === 0 ? (
          <a className="noir-button mt-6" href="#courses">
            {m.design_noir_hero_cta()}
            <NoirIcon className="size-4" name="arrow" />
          </a>
        ) : (
          <QuickBookList listed={listed} locale={props.locale} />
        )}
      </div>
    </section>
  );
}
