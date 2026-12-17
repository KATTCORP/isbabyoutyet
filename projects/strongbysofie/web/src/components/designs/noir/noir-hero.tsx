import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { BookLink } from "@/components/book-link";
import { NoirIcon, NoirLogo, NoirPhoto } from "@/components/designs/noir/noir-ui";
import { ReelVideo } from "@/components/reel-video";
import {
  courseDaysShort,
  courseStartShort,
  isSingleClass,
  localized,
  lowestPrice,
  priceLabel,
  singleClassDaysShort,
} from "@/lib/course-format";
import { photos, reels } from "@/lib/photos";
import type { QuickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * What a row of the first screen's list is for: booking (the design
 * proposal, where "Boka" is all there is), or showing the course further
 * down the page, where its one "Boka" is (the home page).
 */
type QuickRowGo = "book" | "show";

type NoirHeroProps = {
  readonly go: QuickRowGo;
  readonly listed: QuickBook;
  readonly locale: Locale;
};

type QuickRowProps = {
  readonly course: PublicCourse;
  readonly go: QuickRowGo;
  readonly locale: Locale;
};

/** When it runs and what it costs, on one line: a round by its days and start, a single class by its date. */
function quickRowMeta(course: PublicCourse, locale: Locale) {
  const price = lowestPrice(course);
  const from = price === null ? null : priceLabel(price, locale);
  if (isSingleClass(course)) {
    return [singleClassDaysShort(course, locale), from].filter((part) => part !== null).join(" · ");
  }
  return [
    courseDaysShort(course, locale),
    m.course_starts({ date: courseStartShort(course, locale) }),
    from === null ? null : m.quick_book_from_price({ price: from }),
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

/**
 * One open round: its name, when it runs and what it costs, and a blush
 * mark at the end of the line: "Boka", or just an arrow down the page where
 * the course's card has the one "Boka". The row leads to the course's card.
 */
function QuickRow(props: QuickRowProps) {
  return (
    <BookLink ariaLabel={null} className="noir-quick__row" course={props.course}>
      <span className="min-w-0">
        <span className="noir-quick__title">{localized(props.course.title, props.locale)}</span>
        <span className="noir-quick__meta">{quickRowMeta(props.course, props.locale)}</span>
      </span>
      {props.go === "book" ? (
        <span className="noir-quick__go">
          {m.course_book()}
          <NoirIcon className="size-4" name="arrow" />
        </span>
      ) : (
        <span className="noir-quick__go noir-quick__go--down">
          <NoirIcon className="size-4 rotate-90" name="arrow" />
        </span>
      )}
    </BookLink>
  );
}

function QuickBookList(props: NoirHeroProps) {
  return (
    <nav
      aria-label={m.quick_book_label()}
      className={props.go === "show" ? "noir-quick noir-quick--show" : "noir-quick"}
    >
      <p aria-hidden="true" className="noir-caps noir-quick__label">
        {m.quick_book_label()}
      </p>
      <ul>
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <QuickRow course={course} go={props.go} locale={props.locale} />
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

type NoirHeroFrameProps = {
  /** What goes under the line: the way to book. */
  readonly children: ReactNode;
};

/**
 * The clip as an instant photo pinned to the first screen: a white-bordered
 * card, tilted, taped at the top, with a sticker on its corner and the class
 * written underneath by hand. Two more of Sofie's photos peek out behind it;
 * they are only decoration, so they are not read out.
 */
function NoirHeroSnap() {
  return (
    <div className="noir-snap">
      <div aria-hidden="true" className="noir-snap__behind noir-snap__behind--left">
        <NoirPhoto
          className="noir-snap__still"
          eager={false}
          imageClassName="object-[50%_45%]"
          photo={photos.padsAndBaby}
        />
      </div>
      <div aria-hidden="true" className="noir-snap__behind noir-snap__behind--right">
        <NoirPhoto
          className="noir-snap__still"
          eager={false}
          imageClassName="object-[50%_40%]"
          photo={photos.smilePads}
        />
      </div>
      <figure className="noir-snap__card">
        <span aria-hidden="true" className="noir-snap__tape" />
        <ReelVideo className="noir-snap__reel" reel={reels.mammatraning} />
        <figcaption className="noir-snap__caption noir-script">
          {m.course_kind_mammatraning()}
        </figcaption>
        <span aria-hidden="true" className="noir-snap__sticker">
          <NoirIcon className="size-7" name="heart" />
        </span>
      </figure>
    </div>
  );
}

/**
 * The first screen, warm and light: the logo (the page's only one up here:
 * the header has none) and one line in wide capitals, Sofie's clip from a
 * mammaträning class as a tilted instant photo, and the way to book. A
 * scalloped edge at the bottom hands over to the black page below.
 */
export function NoirHeroFrame(props: NoirHeroFrameProps) {
  return (
    <section className="noir-hero noir-light" id="top">
      <div className="noir-hero__copy">
        <NoirLogo className="noir-hero__logo" />
        <h1 className="noir-hero__title">{m.design_noir_hero_title()}</h1>
        <NoirHeroSnap />
        <div className="noir-hero__book">{props.children}</div>
      </div>
    </section>
  );
}

/** The first screen with courses from the backend: every round you can book, each a link. */
export function NoirHero(props: NoirHeroProps) {
  return (
    <NoirHeroFrame>
      {props.listed.courses.length === 0 ? (
        <a className="noir-button mt-6" href="#courses">
          {m.design_noir_hero_cta()}
          <NoirIcon className="size-4" name="arrow" />
        </a>
      ) : (
        <QuickBookList go={props.go} listed={props.listed} locale={props.locale} />
      )}
    </NoirHeroFrame>
  );
}
