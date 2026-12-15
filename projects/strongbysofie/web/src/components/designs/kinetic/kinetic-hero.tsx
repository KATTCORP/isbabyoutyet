import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BookLink } from "@/components/book-link";
import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import { anchorHref, ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
import { KineticPhoto } from "@/components/designs/kinetic/kinetic-photo";
import { courseStartDate, localized, lowestPrice, priceLabel } from "@/lib/course-format";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type KineticHeroProps = {
  readonly locale: Locale;
  /** The first course that takes bookings, teased under the CTAs. */
  readonly nextCourse: PublicCourse | null;
};

/**
 * The first screen: who it's for, a mum and her baby inside a kitchen timer
 * ("din timme") whose coral rim drains as you scroll on, babies welcome on a
 * sticker, the booking button and the next open course.
 */
export function KineticHero(props: KineticHeroProps) {
  return (
    <section aria-labelledby="kt-hero-title" className="kt-hero">
      <div className="kt-hero__inner">
        <p className="kt-hero__kicker">{m.design_kinetic_hero_kicker()}</p>
        <h1 className="kt-hero__title" id="kt-hero-title">
          {m.hero_title()}
        </h1>

        <div className="kt-hero__clock">
          <span aria-hidden="true" className="kt-hero__ring" />
          <KineticPhoto className="kt-hero__photo" eager photo={photos.babyHold} />
          <p className="kt-hero__sticker">{m.babies_title()}</p>
          <p className="kt-hero__hour">
            <BellIcon className="kt-hero__hour-bell" />
            {m.design_kinetic_your_hour()}
          </p>
        </div>

        <p className="kt-hero__body">{m.hero_body()}</p>
        <div className="kt-ctas">
          <a className="kt-btn kt-hero__book" href={anchorHref(ROUND_IDS.courses)}>
            {m.hero_cta()}
          </a>
          <a className="kt-link kt-hero__more" href={anchorHref(ROUND_IDS.training)}>
            {m.hero_cta_secondary()}
          </a>
        </div>
        {props.nextCourse ? <NextRound course={props.nextCourse} locale={props.locale} /> : null}
      </div>
    </section>
  );
}

type NextRoundProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The next open course from the course data: one tap books it. */
function NextRound(props: NextRoundProps) {
  const from = lowestPrice(props.course);
  return (
    <BookLink ariaLabel={null} className="kt-next" course={props.course}>
      <span className="kt-next__text">
        <span className="kt-next__label">{m.design_kinetic_next_round()}</span>
        <span className="kt-next__title">{localized(props.course.title, props.locale)}</span>
        <span className="kt-next__meta">
          <span>{m.course_starts({ date: courseStartDate(props.course, props.locale) })}</span>
          {from === null ? null : (
            <span>{m.design_kinetic_from({ price: priceLabel(from, props.locale) })}</span>
          )}
        </span>
      </span>
      <span className="kt-next__go">{m.course_book()}</span>
    </BookLink>
  );
}
