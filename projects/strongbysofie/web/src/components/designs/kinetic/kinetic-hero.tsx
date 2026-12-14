import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import { anchorHref, ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
import { KineticPhoto } from "@/components/designs/kinetic/kinetic-photo";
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

type KineticHeroProps = {
  readonly locale: Locale;
  /** The first course that takes bookings, teased under the CTAs. */
  readonly nextCourse: PublicCourse | null;
};

/**
 * The walk-out: a live 3:00 clock, the title punching in with motion trails,
 * her caption line on a tilted blush band, and a spinning sticker.
 */
export function KineticHero(props: KineticHeroProps) {
  return (
    <section aria-labelledby="kt-hero-title" className="kt-hero">
      <div className="kt-hero__scoreboard">
        <p className="kt-hero__kicker">
          <span aria-hidden="true" className="kt-live" />
          {m.hero_kicker()}
        </p>
        <div aria-hidden="true" className="kt-hero__clock">
          <BellIcon className="kt-hero__bell" />
          <span className="kt-clockface" />
        </div>
      </div>

      <div className="kt-hero__title-wrap">
        <h1 className="kt-hero__title" id="kt-hero-title">
          {m.hero_title()}
        </h1>
        <span aria-hidden="true" className="kt-hero__ghost kt-hero__ghost--near">
          {m.hero_title()}
        </span>
        <span aria-hidden="true" className="kt-hero__ghost kt-hero__ghost--far">
          {m.hero_title()}
        </span>
      </div>

      <div className="kt-hero__grid">
        <div className="kt-hero__copy">
          <p className="kt-hero__tagline">{m.tagline_show_them()}</p>
          <p className="kt-hero__tagline-body">{m.tagline_body()}</p>
          <p className="kt-hero__body">{m.hero_body()}</p>
          <div className="kt-ctas">
            <a className="kt-btn" href={anchorHref(ROUND_IDS.courses)}>
              <span className="kt-btn__label">{m.hero_cta()}</span>
            </a>
            <a className="kt-btn kt-btn--ghost" href={anchorHref(ROUND_IDS.training)}>
              <span className="kt-btn__label">{m.hero_cta_secondary()}</span>
            </a>
          </div>
          {props.nextCourse ? <NextRound course={props.nextCourse} locale={props.locale} /> : null}
        </div>

        <figure className="kt-hero__media">
          <KineticPhoto className="kt-hero__photo" eager photo={photos.kickBag} />
          <Sticker />
        </figure>
      </div>
    </section>
  );
}

type NextRoundProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function NextRound(props: NextRoundProps) {
  const from = lowestPrice(props.course);
  return (
    <a className="kt-next" href={anchorHref(ROUND_IDS.courses)}>
      <span className="kt-next__label">{m.design_kinetic_next_round()}</span>
      <span className="kt-next__title">{localized(props.course.title, props.locale)}</span>
      <span className="kt-next__meta">
        <span>{courseKindLabel(props.course.kind)}</span>
        <span>{m.course_starts({ date: courseStartDate(props.course, props.locale) })}</span>
        {from === null ? null : (
          <span>{m.design_kinetic_from({ price: priceLabel(from, props.locale) })}</span>
        )}
      </span>
    </a>
  );
}

/** Circular caption that spins around a bell; text sits on a path, so it is decorative only. */
function Sticker() {
  return (
    <svg aria-hidden="true" className="kt-sticker" focusable="false" viewBox="0 0 200 200">
      <defs>
        <path d="M100,100 m-76,0 a76,76 0 1,1 152,0 a76,76 0 1,1 -152,0" id="kt-sticker-path" />
      </defs>
      <circle className="kt-sticker__disc" cx="100" cy="100" r="98" />
      <text className="kt-sticker__text">
        <textPath href="#kt-sticker-path" lengthAdjust="spacingAndGlyphs" textLength="476">
          {m.design_kinetic_sticker()}
        </textPath>
      </text>
      <g className="kt-sticker__bell" transform="translate(70 70) scale(2.5)">
        <path d="M12 2.25a1.5 1.5 0 0 1 1.5 1.5v.62a6.5 6.5 0 0 1 5 6.33v3.9l1.9 2.85a.75.75 0 0 1-.62 1.17H4.22a.75.75 0 0 1-.62-1.17l1.9-2.85v-3.9a6.5 6.5 0 0 1 5-6.33v-.62a1.5 1.5 0 0 1 1.5-1.5Z" />
        <path d="M9.5 19.75a2.5 2.5 0 0 0 5 0" />
      </g>
    </svg>
  );
}
