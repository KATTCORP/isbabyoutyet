import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import {
  ZineArrowRight,
  ZineBabyFace,
  ZineStar,
  ZineSun,
} from "@/components/designs/zine/zine-doodles";
import { anchorHref, courseAnchorId } from "@/components/designs/zine/zine-pages";
import { Overprint, Tape, ZinePhoto } from "@/components/designs/zine/zine-ui";
import { courseStartDate, localized, lowestPrice, priceLabel } from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type ZineHeroProps = {
  readonly locale: Locale;
  /** The next course that can still be booked, teased under the button. */
  readonly nextCourse: PublicCourse | null;
};

/**
 * The cover: the headline, a taped-in collage (a mum and her baby as the big
 * print, a pad kick as the small one), the babies-welcome sticker, the
 * booking button and a yellow note with the next start.
 */
export function ZineHero(props: ZineHeroProps) {
  return (
    <section
      className="mx-auto grid max-w-6xl px-4 pt-5 pb-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-x-10 lg:pt-12 lg:pb-20"
      id="top"
    >
      <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="-rotate-2 bg-(--zine-yellow) px-2 py-1 font-display text-base leading-none uppercase sm:px-2.5 sm:text-xl">
            {m.design_zine_for_who()}
          </span>
          <span className="zine-mono text-[0.7rem] font-bold tracking-wider text-(--zine-blue) uppercase sm:text-xs sm:tracking-widest">
            {m.hero_kicker()}
          </span>
        </p>
        <h1 className="mt-4 font-display text-[clamp(3.4rem,17vw,7.75rem)] leading-[0.8] uppercase lg:mt-6 lg:text-[clamp(5.75rem,9vw,7.25rem)]">
          <Overprint text={m.hero_title()} tone="blue" />
        </h1>
      </div>

      <HeroCollage />

      <div className="mt-14 grid justify-items-start gap-y-6 lg:col-start-1 lg:row-start-2 lg:mt-7 lg:grid-cols-[auto_1fr] lg:items-center lg:gap-x-7 lg:gap-y-8 lg:self-start">
        <p className="order-4 mt-2 max-w-lg text-lg leading-relaxed lg:order-none lg:col-span-2 lg:mt-0">
          {m.hero_body()}
        </p>
        <a
          className="zine-offset-blue order-1 inline-flex min-h-14 items-center gap-3 bg-(--zine-pink) px-7 font-display text-3xl text-(--zine-ink) uppercase transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[2px_2px_0_var(--zine-blue)] lg:order-none"
          href={anchorHref("courses")}
        >
          {m.hero_cta()}
          <ZineArrowRight className="h-5 w-8" />
        </a>
        <a
          className="zine-marker order-3 inline-flex min-h-11 items-center text-xl text-(--zine-blue) underline decoration-(--zine-pink) decoration-4 underline-offset-[6px] hover:decoration-(--zine-blue) lg:order-none"
          href={anchorHref("training")}
        >
          {m.hero_cta_secondary()}
        </a>
        {props.nextCourse ? <NextStart course={props.nextCourse} locale={props.locale} /> : null}
      </div>
    </section>
  );
}

function HeroCollage() {
  return (
    <div className="relative mx-auto mt-8 w-[80%] max-w-sm lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-24 lg:w-full lg:max-w-none lg:self-start">
      <ZineSun className="absolute -bottom-9 -left-12 size-28 text-(--zine-yellow) lg:-top-20 lg:-right-6 lg:bottom-auto lg:left-auto lg:size-56 xl:-right-12" />
      <figure className="zine-print @container relative rotate-2 p-2.5 pb-11 lg:p-3.5 lg:pb-16">
        <Tape className="-top-3 left-5 -rotate-6" />
        <ZinePhoto
          className="aspect-[4/3] [&_img]:object-[35%_40%]"
          eager
          photo={photos.babyBright}
          tone="print"
        />
        <figcaption className="zine-marker absolute bottom-2.5 left-4 -rotate-1 text-[8.2cqw] leading-none text-(--zine-blue) lg:bottom-5 lg:left-6 lg:text-[6.4cqw]">
          {m.design_zine_come_as_you_are()}
        </figcaption>
      </figure>
      <div className="zine-print absolute -right-6 -bottom-10 w-[44%] -rotate-[7deg] p-1.5 pb-5 lg:-right-4 lg:-bottom-24 lg:w-[48%] lg:p-2 lg:pb-8 xl:-right-8">
        <Tape className="zine-tape--pink -top-3 left-1/4 [--zine-tape-width:4rem] rotate-3" />
        <ZinePhoto
          className="aspect-[5/4] [&_img]:object-[50%_22%]"
          eager
          photo={photos.blueGloves}
          tone="duo"
        />
      </div>
      <BabiesSticker />
      <ZineStar className="absolute -bottom-6 left-[38%] size-7 text-(--zine-blue) lg:-bottom-12 lg:size-9" />
    </div>
  );
}

/**
 * The round "babies welcome" sticker, slapped half on the big print and half
 * on the page, right next to the headline. Real text, so it is read out too.
 */
function BabiesSticker() {
  return (
    <p className="zine-slap @container absolute -top-7 -right-9 grid w-32 -rotate-12 place-items-center sm:w-36 lg:-top-28 lg:right-auto lg:-left-16 lg:w-48">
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

type NextStartProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** A yellow note under the button: what starts next, when, and from how much. */
function NextStart(props: NextStartProps) {
  const from = lowestPrice(props.course);
  return (
    <a
      className="group relative order-2 flex max-w-full -rotate-1 items-center gap-4 bg-(--zine-yellow) py-3 pr-4 pl-5 text-(--zine-ink) shadow-[0_10px_16px_-12px_rgb(42_22_80/0.5)] transition-[rotate] hover:rotate-0 lg:order-none lg:col-span-2"
      href={anchorHref(courseAnchorId(props.course))}
    >
      <Tape className="zine-tape--pink -top-3 right-5 [--zine-tape-width:3.5rem] rotate-6" />
      <span>
        <span className="zine-marker block text-xl leading-tight text-(--zine-blue)">
          {m.design_zine_next_start()}
        </span>
        <span className="block font-display text-[1.75rem] leading-[0.95] uppercase">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-2 text-base leading-snug font-semibold">
          <span>{courseStartDate(props.course, props.locale)}</span>
          {from === null ? null : (
            <span className="before:mr-2 before:content-['·']">
              {m.design_zine_from_price({ price: priceLabel(from, props.locale) })}
            </span>
          )}
        </span>
      </span>
      <ZineArrowRight className="h-5 w-8 shrink-0 text-(--zine-blue) transition-[translate] group-hover:translate-x-1" />
    </a>
  );
}
