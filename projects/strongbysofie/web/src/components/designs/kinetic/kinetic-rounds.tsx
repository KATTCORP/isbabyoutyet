import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { KineticCourseCard } from "@/components/designs/kinetic/kinetic-course-card";
import { ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
import { KineticPhoto } from "@/components/designs/kinetic/kinetic-photo";
import { KineticRound } from "@/components/designs/kinetic/kinetic-round";
import { googleMapsUrl } from "@/lib/maps";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { photos } from "@/lib/placeholder-photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type Pillar = {
  readonly body: () => string;
  readonly title: () => string;
};

const PILLARS = [
  { body: m.pillar_technique_body, title: m.pillar_technique },
  { body: m.pillar_strength_body, title: m.pillar_strength },
  { body: m.pillar_cardio_body, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, title: m.pillar_mobility },
] as const satisfies ReadonlyArray<Pillar>;

const BRING_ITEMS = [m.bring_water, m.bring_blanket, m.bring_toy, m.bring_gloves] as const;

/** Round 1: what the training is, the four-part combo, babies, and the kit list. */
export function TrainingRound() {
  return (
    <KineticRound id={ROUND_IDS.training} number={1} title={m.training_title()} tone="blush">
      <div className="kt-split">
        <div className="kt-prose kt-reveal">
          <p className="kt-lead">{m.training_body()}</p>
          <p>{m.training_goal()}</p>
        </div>
        <figure className="kt-photo kt-photo--wide">
          <KineticPhoto className="kt-photo__img" eager={false} photo={photos.padKick} />
        </figure>
      </div>

      <h3 className="kt-subhead">{m.design_kinetic_pillars_title()}</h3>
      <ol className="kt-pillars">
        {PILLARS.map((pillar) => (
          <li className="kt-pillar kt-reveal" key={pillar.title()}>
            <h4 className="kt-pillar__title">{pillar.title()}</h4>
            <p className="kt-pillar__body">{pillar.body()}</p>
          </li>
        ))}
      </ol>

      <div className="kt-band">
        <div className="kt-band__inner">
          <figure className="kt-band__media">
            <KineticPhoto className="kt-band__img" eager={false} photo={photos.babyHold} />
          </figure>
          <div className="kt-band__copy kt-reveal">
            <h3 className="kt-band__title">{m.babies_title()}</h3>
            <p className="kt-band__body">{m.babies_body()}</p>
          </div>
        </div>
      </div>

      <div className="kt-bring">
        <div className="kt-reveal">
          <h3 className="kt-subhead kt-subhead--flush">{m.bring_title()}</h3>
          <p className="kt-bring__intro">{m.bring_intro()}</p>
        </div>
        <ul className="kt-bring__list">
          {BRING_ITEMS.map((item) => (
            <li className="kt-bring__item kt-reveal" key={item()}>
              {item()}
            </li>
          ))}
        </ul>
      </div>
    </KineticRound>
  );
}

type CoursesRoundProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/** Round 2: every course on the card. */
export function CoursesRound(props: CoursesRoundProps) {
  return (
    <KineticRound id={ROUND_IDS.courses} number={2} title={m.nav_courses()} tone="gold">
      <h3 className="kt-subhead kt-subhead--flush">{m.courses_title()}</h3>
      <p className="kt-lead kt-courses__intro">{m.courses_intro()}</p>
      {props.courses.length === 0 ? (
        <p className="kt-empty">{m.courses_empty()}</p>
      ) : (
        <ul className="kt-cards">
          {props.courses.map((course) => (
            <li className="kt-cards__item" key={course.id}>
              <KineticCourseCard course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </KineticRound>
  );
}

/** Round 3: the gym, and the Instagram group chat. */
export function VenueRound() {
  return (
    <KineticRound
      id={ROUND_IDS.venue}
      number={3}
      title={m.design_kinetic_round_venue()}
      tone="acid"
    >
      <div className="kt-split kt-split--venue">
        <figure className="kt-photo kt-photo--wide">
          <KineticPhoto className="kt-photo__img" eager={false} photo={photos.sparring} />
        </figure>
        <div className="kt-prose kt-reveal">
          <h3 className="kt-subhead kt-subhead--flush">{m.venue_title()}</h3>
          <p className="kt-lead">{m.venue_body()}</p>
          <a
            className="kt-map-link"
            href={googleMapsUrl(MALMO_MUAY_THAI)}
            rel="noopener"
            target="_blank"
          >
            {m.calendar_map_link()}
          </a>
        </div>
      </div>

      <div className="kt-community kt-reveal">
        <div>
          <h3 className="kt-subhead kt-subhead--flush">{m.community_title()}</h3>
          <p className="kt-community__body">{m.community_body()}</p>
        </div>
        <a className="kt-btn kt-btn--acid" href={INSTAGRAM_URL} rel="noreferrer" target="_blank">
          <span className="kt-btn__label">
            {m.design_kinetic_instagram_handle({ handle: INSTAGRAM_HANDLE })}
          </span>
        </a>
      </div>
    </KineticRound>
  );
}
