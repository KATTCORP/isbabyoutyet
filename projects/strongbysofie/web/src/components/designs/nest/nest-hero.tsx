import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { nextOpenCourse, startDateDisc } from "@/components/designs/nest/nest-courses";
import { NestIcon, NestPhoto } from "@/components/designs/nest/nest-ui";
import { courseStartDate, localized, lowestPrice, priceLabel } from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NextCourseProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The next open round as a date disc and three short lines, linking down to its details. */
function NextCourse(props: NextCourseProps) {
  const disc = startDateDisc(props.course, props.locale);
  const price = lowestPrice(props.course);
  return (
    <a className="nest-next" href={`#course-${props.course.slug}`}>
      <span aria-hidden="true" className="nest-next__date">
        <span className="nest-next__day">{disc.day}</span>
        <span className="nest-next__month">{disc.month}</span>
      </span>
      <span className="leading-snug">
        <span className="block text-base font-medium text-(--nest-sage)">
          {m.design_nest_next_label()}
        </span>
        <span className="nest-next__title block text-xl font-bold">
          {localized(props.course.title, props.locale)}
        </span>
        <span className="flex flex-wrap gap-x-3 text-base">
          <span>{m.course_starts({ date: courseStartDate(props.course, props.locale) })}</span>
          {price === null ? null : (
            <span className="font-bold whitespace-nowrap text-(--nest-peach)">
              {m.design_nest_from()} {priceLabel(price, props.locale)}
            </span>
          )}
        </span>
      </span>
    </a>
  );
}

/**
 * The first screen: deep green, cream type, and one giant photo disc that
 * runs off the edge. Who it is for, that babies come along, the way to book
 * and the next round, before any scrolling.
 */
export function NestHero(props: NestHeroProps) {
  const next = nextOpenCourse(props.courses);
  return (
    <section className="nest-hero nest-dark" id="top">
      <div className="nest-hero__inner">
        <div className="nest-hero__copy">
          <p className="flex items-center gap-2 text-lg font-semibold text-(--nest-peach)">
            <NestIcon className="size-5" name="glove" />
            {m.hero_kicker()}
          </p>
          <h1 className="nest-display nest-hero__title mt-3 lg:mt-5">{m.hero_title()}</h1>
          <p className="mt-4 max-w-[33rem] text-(--nest-cream) lg:mt-7 lg:text-xl">
            {m.design_nest_hero_lead()}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:mt-9">
            {next === null ? (
              <a className="nest-button nest-button--peach" href="#courses">
                {m.design_nest_step_book_cta()}
                <NestIcon className="size-5" name="arrow" />
              </a>
            ) : (
              <BookLink
                ariaLabel={m.design_nest_book_course({
                  course: localized(next.title, props.locale),
                })}
                className="nest-button nest-button--peach"
                course={next}
              >
                {m.hero_cta()}
                <NestIcon className="size-5" name="arrow" />
              </BookLink>
            )}
            <a
              className="nest-button nest-button--outline-cream max-sm:order-last"
              href="#first-time"
            >
              {m.design_nest_hero_cta_first_time()}
            </a>
            {next === null ? null : (
              <div className="sm:mt-4 sm:w-full">
                <NextCourse course={next} locale={props.locale} />
              </div>
            )}
          </div>
        </div>

        <div className="nest-hero__art">
          <span aria-hidden="true" className="nest-hero__disc" />
          <NestPhoto
            className="nest-hero__photo"
            eager
            imageClassName="object-[42%_0%]"
            photo={photos.babyLaugh}
          />
          <p className="nest-sticker nest-hero__sticker">{m.babies_title()}</p>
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
