import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import {
  Bunting,
  focusRing,
  PosterPhoto,
  Rosette,
  Star,
} from "@/components/designs/poster/poster-ui";
import {
  courseDaysShort,
  courseKindLabel,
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
const HERO_PHOTO_SIZES = "(min-width: 64rem) 33rem, (min-width: 48rem) 57vw, 89vw";

type Message = () => string;

const wordInks = [
  "text-(--p-ink) [--print:var(--p-tomato)]",
  "text-(--p-tomato) [--print:var(--p-ink)]",
] as const;

const promises = [
  m.design_poster_promise_beginners,
  m.design_poster_promise_adapted,
  m.design_poster_promise_as_you_are,
] as const satisfies ReadonlyArray<Message>;

/** One bout on the hero's card: a mini ticket whose stub says "Boka". The whole ticket is the link. */
function Bout(props: { course: PublicCourse; locale: Locale }) {
  const cheapest = lowestPrice(props.course);

  return (
    <BookLink
      ariaLabel={null}
      className={`poster-bout group block rounded-sm ${focusRing}`}
      course={props.course}
    >
      <span className="poster-bout-paper grid min-h-16 grid-cols-[1fr_auto]">
        <span className="poster-bout-body flex flex-col justify-center border-y-2 border-l-2 border-(--p-ink) bg-(--p-card) py-1.5 pr-4 pl-3 text-(--p-ink) sm:pl-3.5">
          <span className="font-display text-[clamp(1.5rem,6.9vw,1.75rem)] leading-[0.95] uppercase">
            {localized(props.course.title, props.locale)}
          </span>
          <span className="mt-0.5 flex flex-wrap gap-x-1.5 text-[0.9375rem] leading-tight font-semibold text-(--p-muted)">
            <span>{courseDaysShort(props.course, props.locale)}</span>
            <span className="before:mr-1.5 before:text-(--p-tomato) before:content-['★']">
              {m.course_starts({ date: courseStartShort(props.course, props.locale) })}
            </span>
          </span>
        </span>
        <span className="poster-bout-stub flex min-w-[5.75rem] flex-col items-center justify-center bg-(--p-ink) px-3 py-2 text-(--p-card)">
          {cheapest === null ? null : (
            <span className="text-[0.8125rem] leading-tight font-bold whitespace-nowrap">
              {m.quick_book_from_price({ price: priceLabel(cheapest, props.locale) })}
            </span>
          )}
          <span className="poster-arrow font-display text-[1.6rem] leading-none whitespace-nowrap text-(--p-gold) uppercase">
            {m.course_book()}
          </span>
        </span>
      </span>
    </BookLink>
  );
}

/**
 * Tonight's card, right under the headline: every course that is open for
 * booking as a ticket you can tap, so nobody has to scroll to find the box
 * office.
 */
function TonightsCard(props: { listed: QuickBook; locale: Locale }) {
  return (
    <nav aria-label={m.quick_book_label()}>
      <p aria-hidden="true" className="flex items-center gap-2.5">
        <span className="poster-ribbon poster-slab bg-(--p-ink) text-xs text-(--p-gold) uppercase sm:text-sm">
          {m.quick_book_label()}
        </span>
        <span className="h-[3px] flex-1 bg-(--p-ink)" />
        <Star className="size-3.5 bg-(--p-tomato)" />
      </p>
      <ol className="mt-2.5 grid gap-2.5 sm:gap-3">
        {props.listed.courses.map((course) => (
          <li key={course.id}>
            <Bout course={course} locale={props.locale} />
          </li>
        ))}
      </ol>
      {props.listed.hasMore ? (
        <a className={`poster-link mt-2 inline-block py-2.5 ${focusRing}`} href="#courses">
          <span className="poster-arrow">{m.quick_book_more()}</span>
        </a>
      ) : null}
    </nav>
  );
}

/**
 * The top of the bill: presenter line, stacked headline with the babies'
 * rosette pinned beside it, who's on, then tonight's card (the courses you
 * can book). The whole cheering group is the picture on the bill, billed as
 * the reigning champions; the pitch follows.
 */
export function PosterHero(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  const listed = quickBook(props.courses);
  const words = m.hero_title().split(/\s+/);

  return (
    <section
      className="relative isolate overflow-hidden [--rays-y:24rem] lg:[--rays-x:74%] lg:[--rays-y:50%]"
      id="top"
    >
      <div aria-hidden="true" className="poster-rays -z-10" />
      <Bunting className="absolute inset-x-0 top-0 -z-10 h-9 w-full sm:h-11 lg:h-14" />

      <div className="mx-auto grid max-w-7xl gap-x-14 px-4 pt-9 pb-12 sm:px-6 sm:pt-14 lg:grid-cols-[1.18fr_1fr] lg:grid-rows-[auto_auto_1fr] lg:pt-20 lg:pb-20">
        <div className="relative min-w-0 lg:col-start-1 lg:row-start-1">
          <p className="flex items-center gap-2 pr-[25vw] sm:gap-2.5 sm:pr-40 lg:pr-0">
            <Star className="size-3.5 bg-(--p-tomato)" />
            <span className="poster-slab text-[0.6875rem] tracking-[0.08em] whitespace-nowrap uppercase sm:text-sm sm:tracking-[0.14em]">
              {m.design_poster_presents({ name: m.app_name() })}
            </span>
            <span aria-hidden="true" className="h-[3px] min-w-0 flex-1 bg-(--p-ink)" />
            <span className="flex max-lg:hidden">
              <Star className="size-3.5 bg-(--p-tomato)" />
            </span>
          </p>

          <h1 className="mt-1.5 font-display text-[clamp(3rem,14.5vw,8rem)] leading-[0.82] uppercase sm:mt-3 lg:mt-5 lg:text-[clamp(5.5rem,8.6vw,8.75rem)]">
            {words.map((word, index) => (
              <span
                className={`poster-print block ${wordInks[index % wordInks.length] ?? ""}`}
                key={`${index}-${word}`}
              >
                {word}{" "}
              </span>
            ))}
          </h1>

          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-y-[3px] border-(--p-ink) py-1.5 sm:mt-4 sm:gap-x-3 sm:py-2 lg:mt-6">
            <span className="font-display text-[1.35rem] leading-none uppercase sm:text-3xl">
              {courseKindLabel("mammatraning")}
            </span>
            <Star className="size-3.5 bg-(--p-tomato) sm:size-4" />
            <span className="font-display text-[1.35rem] leading-none uppercase sm:text-3xl">
              {courseKindLabel("tjejtraning")}
            </span>
            <span className="poster-slab ml-auto text-sm tracking-[0.14em] text-(--p-tomato-deep) uppercase max-sm:hidden">
              {m.hero_kicker()}
            </span>
          </p>

          <Rosette className="absolute -top-6 -right-3 z-10 w-[26vw] -rotate-6 sm:-top-7 sm:right-0 sm:w-36 lg:-top-9 lg:right-auto lg:left-[calc(100%-2.5rem)] lg:w-40 xl:w-44">
            <span className="poster-slab poster-rosette-small block uppercase">
              {m.design_poster_special_guests()}
            </span>
            <span className="poster-rosette-big block font-display uppercase">
              {m.design_poster_babies_welcome()}
            </span>
          </Rosette>
        </div>

        <div className="mt-4 min-w-0 sm:mt-6 lg:col-start-1 lg:row-start-2">
          {listed.courses.length > 0 ? (
            <TonightsCard listed={listed} locale={props.locale} />
          ) : (
            <a
              className={`inline-grid min-h-14 -skew-x-6 place-items-center rounded-sm bg-(--p-tomato) px-7 py-3 text-(--p-card) shadow-[5px_5px_0_var(--p-ink)] transition-transform hover:-translate-y-0.5 ${focusRing}`}
              href="#courses"
            >
              <span className="block skew-x-6 font-display text-[1.75rem] leading-none uppercase">
                {m.hero_cta()}
              </span>
            </a>
          )}
        </div>

        <figure className="relative mx-auto mt-9 w-full max-w-md lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:max-w-none lg:self-center">
          <PosterPhoto
            className="poster-frame aspect-[5/4] rotate-1 lg:aspect-square"
            eager={HERO_PHOTO_SIZES}
            imgClassName="object-[50%_75%]"
            lift={1}
            photo={photos.groupCheer}
            tone="colour"
          />
          <p className="poster-slab absolute -top-3 right-4 -rotate-2 bg-(--p-ink) px-2.5 py-1 text-xs tracking-[0.1em] text-(--p-gold) uppercase sm:hidden">
            {m.hero_kicker()}
          </p>
          <figcaption className="absolute -bottom-5 -left-1 -rotate-3 border-[3px] border-(--p-ink) bg-(--p-gold) px-3.5 pt-1.5 pb-1 shadow-[4px_4px_0_var(--p-ink)] sm:-left-4 sm:px-5 sm:pt-2 sm:pb-1.5 lg:-bottom-7 lg:-left-7">
            <span className="poster-slab flex items-center gap-1.5 text-[0.6875rem] tracking-[0.1em] text-(--p-tomato-deep) uppercase sm:text-sm">
              <Star className="size-3 bg-(--p-tomato)" />
              {m.design_poster_champions()}
            </span>
            <span className="block font-display text-[2rem] leading-[0.95] uppercase sm:text-[2.75rem] lg:text-[3.25rem]">
              {m.design_poster_squad()}
            </span>
          </figcaption>
        </figure>

        <div className="mt-7 flex min-w-0 flex-col gap-5 sm:mt-8 sm:gap-6 lg:col-start-1 lg:row-start-3 lg:mt-8">
          <p className="flex items-center justify-end gap-2.5 sm:gap-3 lg:justify-start">
            <span className="poster-slab text-2xl uppercase sm:text-3xl">
              {m.design_poster_you()}
            </span>
            <span className="poster-slab grid size-10 flex-none -rotate-12 place-items-center rounded-full bg-(--p-tomato) text-base text-(--p-card) lowercase ring-[3px] ring-(--p-ink) sm:size-12 sm:text-lg">
              {m.design_poster_vs()}
            </span>
            <span className="font-display text-[2rem] leading-none text-(--p-tomato-deep) uppercase sm:text-[2.6rem]">
              {m.design_poster_opponent()}
            </span>
          </p>

          <p className="poster-copy">{m.hero_body()}</p>

          <ul className="poster-ticks flex flex-col gap-x-6 gap-y-1.5 font-semibold sm:flex-row sm:flex-wrap">
            {promises.map((promise) => (
              <li key={promise()}>{promise()}</li>
            ))}
          </ul>

          <a className={`poster-link self-start py-2.5 ${focusRing}`} href="#training">
            <span className="poster-arrow">{m.hero_cta_secondary()}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
