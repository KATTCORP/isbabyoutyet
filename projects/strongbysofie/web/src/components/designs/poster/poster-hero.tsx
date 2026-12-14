import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { focusRing, Kicker, PosterPhoto } from "@/components/designs/poster/poster-ui";
import { courseKindLabel, lowestPrice, priceLabel } from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const wordTones = [
  "text-(--p-bone) poster-print-red",
  "text-(--p-gold) poster-print-red",
  "text-(--p-blush) poster-print-ink",
] as const;

/** The cheapest open spot across every bookable course, for the starburst. */
function cheapestOpenPrice(courses: ReadonlyArray<PublicCourse>) {
  return courses
    .filter((course) => course.status === "open")
    .map((course) => lowestPrice(course))
    .reduce<number | null>(
      (lowest, price) => (price !== null && (lowest === null || price < lowest) ? price : lowest),
      null,
    );
}

/** The top of the bill: presenter line, stacked headline, the bout, the star. */
export function PosterHero(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  const cheapest = cheapestOpenPrice(props.courses);
  const words = m.hero_title().split(/\s+/);

  return (
    <section className="relative isolate overflow-hidden" id="top">
      <div aria-hidden="true" className="poster-rays -z-10" />
      <div aria-hidden="true" className="poster-halftone -z-10" />
      <div
        aria-hidden="true"
        className="poster-halftone -z-10 [--dot-at:0%_100%] [--dot:var(--p-gold)] [--dot-opacity:0.3]"
      />

      <div className="mx-auto max-w-7xl px-4 pt-8 pb-14 sm:px-6 lg:grid lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-12 lg:pt-14 lg:pb-20">
        <div>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="h-0.5 flex-1 bg-(--p-gold)" />
            <Kicker className="text-(--p-gold)">
              {m.design_poster_presents({ name: m.app_name() })}
            </Kicker>
            <span aria-hidden="true" className="h-0.5 flex-1 bg-(--p-gold) lg:hidden" />
          </div>

          <p className="mt-5 inline-block -skew-x-12 bg-(--p-red) px-4 py-1.5">
            <span className="poster-slab block skew-x-12 text-sm tracking-[0.2em] uppercase sm:text-base">
              {m.hero_kicker()}
            </span>
          </p>

          <h1 className="mt-4 font-display text-[clamp(3.6rem,17vw,10rem)] leading-[0.82] uppercase lg:text-[clamp(6rem,9.5vw,9.5rem)]">
            {words.map((word, index) => (
              <span
                className={`block ${wordTones[index % wordTones.length] ?? ""}`}
                key={`${index}-${word}`}
              >
                {word}{" "}
              </span>
            ))}
          </h1>

          <p className="mt-6 flex items-center gap-3 sm:gap-4">
            <span className="poster-slab text-3xl uppercase sm:text-4xl">
              {m.design_poster_you()}
            </span>
            <span className="poster-slab grid size-12 flex-none -rotate-12 place-items-center rounded-full bg-(--p-red) text-lg text-(--p-bone) uppercase ring-4 ring-(--p-gold) sm:size-14 sm:text-xl">
              {m.design_poster_vs()}
            </span>
            <span className="poster-outline font-display text-4xl uppercase sm:text-5xl">
              {m.design_poster_opponent()}
            </span>
          </p>

          <p className="mt-6 max-w-xl text-lg text-(--p-bone)/90 sm:text-xl">{m.hero_body()}</p>

          <div className="mt-8 flex flex-wrap gap-4">
            <a
              className={`inline-block -skew-x-12 bg-(--p-gold) px-7 py-3 text-(--p-ink) shadow-[6px_6px_0_var(--p-red)] transition-transform hover:-translate-y-0.5 hover:shadow-[8px_8px_0_var(--p-red)] ${focusRing}`}
              href="#courses"
            >
              <span className="block skew-x-12 font-display text-2xl uppercase">
                {m.hero_cta()}
              </span>
            </a>
            <a
              className={`inline-block -skew-x-12 border-2 border-(--p-bone) px-6 py-3 transition-colors hover:bg-(--p-bone) hover:text-(--p-ink) ${focusRing}`}
              href="#training"
            >
              <span className="block skew-x-12 font-display text-xl uppercase">
                {m.hero_cta_secondary()}
              </span>
            </a>
          </div>
        </div>

        <div className="relative mx-auto mt-14 max-w-md lg:mt-0">
          <PosterPhoto
            className="aspect-[4/5] rotate-2 border-[10px] border-(--p-paper) shadow-[14px_14px_0_var(--p-red)]"
            eager
            photo={photos.kickBag}
            tone="red"
          />
          {cheapest === null ? null : (
            <p className="poster-star absolute -top-10 -left-6 grid size-32 place-items-center bg-(--p-gold) p-6 text-center text-(--p-ink) sm:-left-12 sm:size-40">
              <span className="poster-slab text-base leading-tight uppercase sm:text-xl">
                {m.design_poster_from({ price: priceLabel(cheapest, props.locale) })}
              </span>
            </p>
          )}
          <p className="absolute -right-2 -bottom-6 -rotate-3 bg-(--p-ink) px-3 py-2 whitespace-nowrap ring-2 ring-(--p-gold)">
            <span className="font-display text-lg text-(--p-gold) uppercase sm:text-xl">
              {courseKindLabel("mammatraning")}
            </span>{" "}
            <span
              aria-hidden="true"
              className="poster-star mx-2 inline-block size-3 bg-(--p-bone) align-middle poster-star-still"
            />
            <span className="font-display text-lg text-(--p-blush) uppercase sm:text-xl">
              {courseKindLabel("tjejtraning")}
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
