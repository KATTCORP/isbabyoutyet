import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import {
  ZineArrowRight,
  ZineBabyFace,
  ZineStar,
  ZineSun,
} from "@/components/designs/zine/zine-doodles";
import { anchorHref } from "@/components/designs/zine/zine-pages";
import { Overprint, Tape, ZineLabel, ZinePhoto } from "@/components/designs/zine/zine-ui";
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
const HERO_PHOTO_SIZES = "(min-width: 64rem) 28rem, (min-width: 48rem) 49vw, 72vw";

type ZineHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * The cover: the headline with the babies-welcome sticker slapped beside it,
 * then straight to business: every course you can book as a tear-off ticket.
 * The taped-in collage (Sofie's babies-at-the-tyres photo as the big print,
 * a grin behind the gloves as the small one) and the pitch follow; on a phone
 * the laughing mums are the last thing in the first screen.
 */
export function ZineHero(props: ZineHeroProps) {
  const listed = quickBook(props.courses);
  return (
    <section
      className="mx-auto grid max-w-6xl px-4 pt-2 pb-10 sm:px-6 sm:pt-6 sm:pb-16 lg:grid-cols-[1.15fr_0.85fr] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10 lg:pt-8 lg:pb-20"
      id="top"
    >
      <div className="relative lg:col-start-1 lg:row-start-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pr-24 sm:pr-40 lg:pr-0">
          <span className="-rotate-2 bg-(--zine-yellow) px-2 py-1 font-display text-base leading-none uppercase sm:px-2.5 sm:text-xl">
            {m.design_zine_for_who()}
          </span>
          <span className="zine-mono text-[0.7rem] font-bold tracking-wider text-(--zine-blue) uppercase sm:text-xs sm:tracking-widest">
            {m.hero_kicker()}
          </span>
        </p>
        <h1 className="mt-2.5 font-display text-[clamp(3.1rem,16vw,7.75rem)] leading-[0.8] uppercase sm:mt-4 lg:mt-5 lg:text-[clamp(5.75rem,9vw,7.25rem)]">
          <Overprint text={m.hero_title()} tone="blue" />
        </h1>
        <BabiesSticker />
      </div>

      <div className="mt-5 sm:mt-7 lg:col-start-1 lg:row-start-2 lg:mt-6">
        {listed.courses.length > 0 ? (
          <BookingStubs listed={listed} locale={props.locale} />
        ) : (
          <a
            className="zine-offset-blue inline-flex min-h-14 items-center gap-3 bg-(--zine-pink) px-7 font-display text-3xl text-(--zine-ink) uppercase transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[2px_2px_0_var(--zine-blue)]"
            href={anchorHref("courses")}
          >
            {m.hero_cta()}
            <ZineArrowRight className="h-5 w-8" />
          </a>
        )}
      </div>

      <HeroCollage />

      <div className="mt-10 grid content-start justify-items-start gap-y-3 lg:col-start-1 lg:row-start-3 lg:mt-8">
        <p className="max-w-lg text-lg leading-relaxed">{m.hero_body()}</p>
        <a
          className="zine-marker inline-flex min-h-11 items-center text-xl text-(--zine-blue) underline decoration-(--zine-pink) decoration-4 underline-offset-[6px] hover:decoration-(--zine-blue)"
          href={anchorHref("training")}
        >
          {m.hero_cta_secondary()}
        </a>
      </div>
    </section>
  );
}

type BookingStubsProps = {
  readonly listed: QuickBook;
  readonly locale: Locale;
};

/**
 * Every course that is open, as tear-off tickets right under the headline:
 * a yellow ticket with the course and when it runs, and a pink stub with the
 * from-price and "Boka". The whole ticket is the booking link.
 */
function BookingStubs(props: BookingStubsProps) {
  return (
    <nav aria-label={m.quick_book_label()} className="max-w-xl">
      <p
        aria-hidden="true"
        className="zine-marker flex items-center gap-2 text-[1.35rem] leading-none text-(--zine-blue)"
      >
        {m.quick_book_label()}
        <ZineArrowRight className="h-4 w-7 translate-y-0.5 rotate-90 text-(--zine-pink)" />
      </p>
      <ul className="zine-stubs mt-2.5 grid gap-3">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <BookingStub course={course} locale={props.locale} />
          </li>
        ))}
      </ul>
      {props.listed.hasMore ? (
        <a
          className="zine-marker mt-2 inline-flex min-h-11 items-center text-xl text-(--zine-blue) underline decoration-(--zine-pink) decoration-4 underline-offset-[6px] hover:decoration-(--zine-blue)"
          href={anchorHref("courses")}
        >
          {m.quick_book_more()}
        </a>
      ) : null}
    </nav>
  );
}

type BookingStubProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function BookingStub(props: BookingStubProps) {
  const from = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="zine-stub group block" course={props.course}>
      <span className="zine-stub__paper grid min-h-16 grid-cols-[1fr_auto] text-(--zine-ink)">
        <span className="zine-stub__body flex flex-col justify-center bg-(--zine-yellow) py-2 pr-3 pl-4">
          <span className="font-display text-[clamp(1.45rem,6.7vw,1.65rem)] leading-[0.95] uppercase">
            {localized(props.course.title, props.locale)}
          </span>
          <span className="mt-0.5 flex flex-wrap gap-x-1.5 text-[0.9375rem] leading-tight font-semibold">
            <span>{courseDaysShort(props.course, props.locale)}</span>
            <span className="before:mr-1.5 before:content-['·']">
              {m.course_starts({ date: courseStartShort(props.course, props.locale) })}
            </span>
          </span>
        </span>
        <span className="zine-stub__tear flex min-w-[5.5rem] flex-col items-center justify-center bg-(--zine-pink) px-2.5 py-2">
          {from === null ? null : (
            <span className="text-[0.8125rem] leading-tight font-bold whitespace-nowrap">
              {m.quick_book_from_price({ price: priceLabel(from, props.locale) })}
            </span>
          )}
          <span className="flex items-center gap-1.5 font-display text-[1.6rem] leading-none uppercase">
            {m.course_book()}
            <ZineArrowRight className="h-4 w-5.5 transition-[translate] group-hover:translate-x-1" />
          </span>
        </span>
      </span>
    </BookLink>
  );
}

/**
 * The babies at the tyres, glued in whole and labelled with the label maker
 * so nobody has to guess who is who; her grin behind the gloves is taped over
 * the corner. The crop keeps the laughing mums at the top and a strip of
 * empty mat at the bottom, which is where the small print lands.
 */
function HeroCollage() {
  return (
    <div className="relative mx-auto mt-7 w-[80%] max-w-sm pb-12 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-20 lg:w-full lg:max-w-none lg:self-start lg:pb-16">
      <ZineSun className="absolute bottom-0 -left-12 size-28 text-(--zine-yellow) lg:-top-20 lg:-right-6 lg:bottom-auto lg:left-auto lg:size-56 xl:-right-12" />
      <figure className="zine-print @container relative rotate-2 p-2.5 lg:p-3.5">
        <Tape className="-top-3 left-5 -rotate-6" />
        <div className="relative">
          <ZinePhoto
            className="aspect-[4/5] [&_img]:object-[50%_35%]"
            eager={HERO_PHOTO_SIZES}
            photo={photos.tyreBabiesLaugh}
            tone="print"
          />
          <p className="absolute top-[14%] -left-[5%] z-3 flex -rotate-3 items-center gap-[1cqw] lg:top-[22%]">
            <ZineLabel className="text-[4.4cqw]" text={m.design_zine_label_mums()} />
            <ZineArrowRight className="h-[5.5cqw] w-[8cqw] -rotate-12 text-(--zine-yellow)" />
          </p>
          <p className="absolute bottom-[5%] left-[5%] z-3 flex rotate-2 flex-col items-center">
            <ZineArrowRight className="mb-[1cqw] h-[6cqw] w-[10cqw] -rotate-90 text-(--zine-yellow)" />
            <ZineLabel className="text-[4.4cqw]" text={m.design_zine_label_babies()} />
          </p>
        </div>
        <figcaption className="zine-marker w-[57%] -rotate-1 px-[1.5cqw] pt-[3.5cqw] pb-[1.5cqw] text-[7.4cqw] leading-none text-(--zine-blue) lg:text-[6.2cqw]">
          {m.design_zine_hero_caption()}
        </figcaption>
      </figure>
      <div className="zine-print absolute -right-6 bottom-0 w-[42%] -rotate-[7deg] p-1.5 pb-5 lg:-right-4 lg:p-2 lg:pb-8 xl:-right-8">
        <Tape className="zine-tape--pink -top-3 left-1/4 [--zine-tape-width:4rem] rotate-3" />
        <ZinePhoto
          className="aspect-[4/5] [&_img]:object-top"
          eager={false}
          photo={photos.glovesGrin}
          tone="print"
        />
      </div>
      <ZineStar className="absolute bottom-1 left-[36%] size-7 text-(--zine-blue) lg:bottom-2 lg:size-9" />
    </div>
  );
}

/**
 * The round "babies welcome" sticker, slapped on the page right beside the
 * headline (and half on the big print where the collage sits next to it).
 * Real text, so it is read out too.
 */
function BabiesSticker() {
  return (
    <p className="zine-slap @container absolute -top-1 -right-3 z-10 grid w-24 rotate-12 place-items-center sm:top-0 sm:right-0 sm:w-40 lg:-top-6 lg:right-auto lg:left-[calc(100%-2rem)] lg:w-48 lg:-rotate-12">
      <svg aria-hidden="true" className="col-start-1 row-start-1 size-full" viewBox="0 0 200 200">
        <circle
          cx="100"
          cy="100"
          fill="var(--zine-pink)"
          r="86"
          stroke="var(--zine-pink)"
          strokeDasharray="0.01 22.505"
          strokeLinecap="round"
          strokeWidth="22"
        />
        <circle
          cx="100"
          cy="100"
          fill="none"
          r="80"
          stroke="var(--zine-ink)"
          strokeDasharray="3 6"
          strokeWidth="2"
        />
      </svg>
      <span className="col-start-1 row-start-1 flex w-min flex-col items-center text-center font-display text-[18.5cqw] leading-[0.84] text-(--zine-ink) uppercase">
        <ZineBabyFace className="mb-[3cqw] size-[27cqw] text-(--zine-ink)" />
        {m.design_zine_sticker()}
      </span>
    </p>
  );
}
