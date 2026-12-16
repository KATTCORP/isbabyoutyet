import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { BellIcon } from "@/components/designs/kinetic/kinetic-icons";
import { anchorHref, ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
import { KineticQuickBook } from "@/components/designs/kinetic/kinetic-quick-book";
import { ReelVideo } from "@/components/reel-video";
import { reels } from "@/lib/photos";
import { quickBook } from "@/lib/quick-book";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type KineticHeroProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * The first screen: who it's for, Sofie's clip from a mammaträning class
 * playing as the face of a kitchen timer ("din timme") whose coral rim
 * drains as you scroll on, babies welcome on a sticker, and every course she
 * can book as one tap. The clip's pause button sits on the rim like the
 * timer's own stop button. The paragraph comes after them. With nothing open
 * yet, the booking button points at the course section instead.
 */
export function KineticHero(props: KineticHeroProps) {
  const listed = quickBook(props.courses);
  const hasList = listed.courses.length > 0;
  return (
    <section aria-labelledby="kt-hero-title" className="kt-hero">
      <div className="kt-hero__inner">
        <p className="kt-hero__kicker">{m.design_kinetic_hero_kicker()}</p>
        <h1 className="kt-hero__title" id="kt-hero-title">
          {m.hero_title()}
        </h1>

        <div className="kt-hero__clock">
          <span aria-hidden="true" className="kt-hero__ring" />
          <ReelVideo className="kt-hero__reel" reel={reels.mammatraning} />
          <p className="kt-hero__sticker">{m.babies_title()}</p>
          <p className="kt-hero__hour">
            <BellIcon className="kt-hero__hour-bell" />
            {m.design_kinetic_your_hour()}
          </p>
        </div>

        {hasList ? <KineticQuickBook listed={listed} locale={props.locale} /> : null}

        <p className="kt-hero__body">{m.hero_body()}</p>
        <div className="kt-ctas">
          {hasList ? null : (
            <a className="kt-btn kt-hero__book" href={anchorHref(ROUND_IDS.courses)}>
              {m.hero_cta()}
            </a>
          )}
          <a className="kt-link kt-hero__more" href={anchorHref(ROUND_IDS.training)}>
            {m.hero_cta_secondary()}
          </a>
        </div>
      </div>
    </section>
  );
}
