import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import {
  Bunting,
  focusRing,
  PosterPhoto,
  Rosette,
  Star,
} from "@/components/designs/poster/poster-ui";
import {
  courseKindLabel,
  courseStartDate,
  localized,
  lowestPrice,
  priceLabel,
} from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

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

/** The open course that starts first: the teaser under the headline. */
function nextOpenCourse(courses: ReadonlyArray<PublicCourse>) {
  return (
    courses
      .filter((course) => course.status === "open")
      .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
      .at(0) ?? null
  );
}

/** A torn-off mini ticket: when the next course starts and what it costs from. */
function NextUp(props: { course: PublicCourse; locale: Locale }) {
  const cheapest = lowestPrice(props.course);

  return (
    <a
      className={`poster-teaser group grid grid-cols-[1fr_auto] text-(--p-ink) ${focusRing}`}
      href={`#${props.course.slug}`}
    >
      <span className="poster-teaser-body block bg-(--p-card) py-2.5 pr-5 pl-4">
        <span className="block text-xs font-bold tracking-[0.14em] text-(--p-tomato-deep) uppercase">
          {m.design_poster_next_start()}
        </span>
        <span className="mt-0.5 block font-display text-[1.7rem] leading-none uppercase">
          {courseStartDate(props.course, props.locale)}
        </span>
        <span className="poster-arrow mt-1 block text-[0.9375rem] leading-tight font-semibold group-hover:underline">
          {localized(props.course.title, props.locale)}
        </span>
      </span>
      {cheapest === null ? null : (
        <span className="poster-teaser-stub grid place-items-center bg-(--p-gold) px-4 text-center">
          <span className="poster-slab block w-[5.5rem] text-base leading-tight uppercase">
            {m.design_poster_from({ price: priceLabel(cheapest, props.locale) })}
          </span>
        </span>
      )}
    </a>
  );
}

/** The top of the bill: presenter line, stacked headline, who's on, and the stars of the show. */
export function PosterHero(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  const next = nextOpenCourse(props.courses);
  const words = m.hero_title().split(/\s+/);

  return (
    <section
      className="relative isolate overflow-hidden [--rays-y:24rem] lg:[--rays-x:74%] lg:[--rays-y:50%]"
      id="top"
    >
      <div aria-hidden="true" className="poster-rays -z-10" />
      <Bunting className="absolute inset-x-0 top-0 -z-10 h-11 w-full lg:h-14" />

      <div className="mx-auto grid max-w-7xl gap-x-14 px-4 pt-12 pb-12 sm:px-6 lg:grid-cols-[1.18fr_1fr] lg:grid-rows-[auto_1fr] lg:pt-24 lg:pb-20">
        <div className="lg:col-start-1 lg:row-start-1">
          <p className="flex items-center gap-2.5">
            <Star className="size-3.5 bg-(--p-tomato)" />
            <span className="poster-slab text-xs tracking-[0.14em] uppercase sm:text-sm">
              {m.design_poster_presents({ name: m.app_name() })}
            </span>
            <span aria-hidden="true" className="h-[3px] flex-1 bg-(--p-ink)" />
            <Star className="size-3.5 bg-(--p-tomato)" />
          </p>

          <h1 className="mt-2 font-display text-[clamp(3.3rem,17.2vw,8rem)] leading-[0.82] uppercase lg:mt-5 lg:text-[clamp(5.5rem,8.6vw,8.75rem)]">
            {words.map((word, index) => (
              <span
                className={`poster-print block ${wordInks[index % wordInks.length] ?? ""}`}
                key={`${index}-${word}`}
              >
                {word}{" "}
              </span>
            ))}
          </h1>

          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-y-[3px] border-(--p-ink) py-2 lg:mt-6">
            <span className="font-display text-[1.6rem] leading-none uppercase sm:text-3xl">
              {courseKindLabel("mammatraning")}
            </span>
            <Star className="size-4 bg-(--p-tomato)" />
            <span className="font-display text-[1.6rem] leading-none uppercase sm:text-3xl">
              {courseKindLabel("tjejtraning")}
            </span>
            <span className="poster-slab ml-auto text-sm tracking-[0.14em] text-(--p-tomato-deep) uppercase max-sm:hidden">
              {m.hero_kicker()}
            </span>
          </p>
        </div>

        <div className="relative mx-auto mt-6 w-full max-w-md lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:max-w-none lg:self-center">
          <PosterPhoto
            className="poster-frame aspect-[8/5] rotate-1 lg:aspect-[4/5]"
            eager
            imgClassName="object-[46%_30%]"
            lift={1}
            photo={photos.babyBright}
            tone="blush"
          />
          <p className="poster-slab absolute -top-3 right-4 -rotate-2 bg-(--p-ink) px-2.5 py-1 text-xs tracking-[0.1em] text-(--p-gold) uppercase sm:hidden">
            {m.hero_kicker()}
          </p>
          <Rosette className="absolute -bottom-12 -left-2 w-[7.75rem] -rotate-6 sm:w-36 lg:-bottom-14 lg:-left-12 lg:w-48">
            <span className="poster-slab poster-rosette-small block uppercase">
              {m.design_poster_special_guests()}
            </span>
            <span className="poster-rosette-big block font-display uppercase">
              {m.design_poster_babies_welcome()}
            </span>
          </Rosette>
        </div>

        <div className="mt-5 flex flex-col gap-5 sm:mt-8 sm:gap-6 lg:col-start-1 lg:row-start-2 lg:mt-7">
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

          <p className="poster-copy order-last lg:order-none">{m.hero_body()}</p>

          <div className="flex flex-wrap items-stretch gap-x-6 gap-y-5">
            <a
              className={`grid min-h-14 -skew-x-6 place-items-center rounded-sm bg-(--p-tomato) px-7 py-3 text-(--p-card) shadow-[5px_5px_0_var(--p-ink)] transition-transform hover:-translate-y-0.5 ${focusRing}`}
              href="#courses"
            >
              <span className="block skew-x-6 font-display text-[1.75rem] leading-none uppercase">
                {m.hero_cta()}
              </span>
            </a>
            {next === null ? null : <NextUp course={next} locale={props.locale} />}
          </div>

          <ul className="poster-ticks flex flex-col gap-x-6 gap-y-1.5 font-semibold sm:flex-row sm:flex-wrap">
            {promises.map((promise) => (
              <li key={promise()}>{promise()}</li>
            ))}
          </ul>

          <a className={`poster-link order-last self-start py-2.5 ${focusRing}`} href="#training">
            <span className="poster-arrow">{m.hero_cta_secondary()}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
