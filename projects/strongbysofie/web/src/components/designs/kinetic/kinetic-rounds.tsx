import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { KineticCourseCard } from "@/components/designs/kinetic/kinetic-course-card";
import { ROUND_IDS } from "@/components/designs/kinetic/kinetic-links";
import { KineticPhoto } from "@/components/designs/kinetic/kinetic-photo";
import { KineticRound } from "@/components/designs/kinetic/kinetic-round";
import { googleMapsUrl } from "@/lib/maps";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { photos } from "@/lib/photos";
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

/**
 * Round 1: what the training is, beside a one-two of tall photos (a kick,
 * then a punch that lands as you scroll), the four-part combo, and her
 * caption line.
 */
export function TrainingRound() {
  return (
    <KineticRound id={ROUND_IDS.training} number={1} title={m.training_title()} tone="cream">
      <div className="kt-split">
        <div className="kt-prose">
          <p className="kt-lead">{m.training_body()}</p>
          <p>{m.training_goal()}</p>
        </div>
        <div className="kt-duo">
          <figure className="kt-duo__one">
            <KineticPhoto className="kt-photo__img kt-duo__kick" photo={photos.bodyKick} />
          </figure>
          <figure className="kt-duo__two">
            <KineticPhoto className="kt-photo__img kt-duo__punch" photo={photos.bagHook} />
          </figure>
        </div>
      </div>

      <div className="kt-combo">
        <h3 className="kt-h3">{m.design_kinetic_pillars_title()}</h3>
        <ol className="kt-combo__list">
          {PILLARS.map((pillar) => (
            <li className="kt-combo__item" key={pillar.title()}>
              <span aria-hidden="true" className="kt-combo__dial" />
              <h4 className="kt-combo__title">{pillar.title()}</h4>
              <p className="kt-combo__body">{pillar.body()}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="kt-shout">
        <figure className="kt-shout__media">
          <KineticPhoto className="kt-shout__img" photo={photos.glovesGrin} />
        </figure>
        <div className="kt-shout__copy">
          <p className="kt-shout__line">
            <span>{m.tagline_show_them()}</span>
          </p>
          <p className="kt-shout__body">{m.tagline_body()}</p>
        </div>
      </div>
    </KineticRound>
  );
}

/** Round 2: babies come along, and what to pack. */
export function BabiesRound() {
  return (
    <KineticRound
      id={ROUND_IDS.babies}
      number={2}
      title={m.design_kinetic_round_babies()}
      tone="butter"
    >
      <div className="kt-baby">
        <figure className="kt-baby__media">
          <KineticPhoto className="kt-baby__img" photo={photos.padsAndBaby} />
        </figure>
        <div className="kt-baby__copy">
          <h3 className="kt-h3">{m.babies_title()}</h3>
          <p className="kt-lead">{m.babies_body()}</p>
          <div className="kt-bring">
            <KineticPhoto className="kt-bring__img" photo={photos.padsAndToys} />
            <h3 className="kt-bring__title">{m.bring_title()}</h3>
            <p className="kt-bring__intro">{m.bring_intro()}</p>
            <ul className="kt-bring__list">
              {BRING_ITEMS.map((item) => (
                <li className="kt-bring__item" key={item()}>
                  {item()}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </KineticRound>
  );
}

type CoursesRoundProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/** Round 3: every course on a card. */
export function CoursesRound(props: CoursesRoundProps) {
  return (
    <KineticRound id={ROUND_IDS.courses} number={3} title={m.nav_courses()} tone="coral">
      <div className="kt-courses__intro">
        <h3 className="kt-h3">{m.courses_title()}</h3>
        <p className="kt-lead">{m.courses_intro()}</p>
      </div>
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

/** Round 4: the gym, how to get there, and the Instagram group chat. */
export function VenueRound() {
  return (
    <KineticRound
      id={ROUND_IDS.venue}
      number={4}
      title={m.design_kinetic_round_venue()}
      tone="cream"
    >
      <div className="kt-venue">
        <div className="kt-prose">
          <h3 className="kt-h3">{m.venue_title()}</h3>
          <p className="kt-lead">{m.venue_body()}</p>
          <a
            className="kt-address"
            href={googleMapsUrl(MALMO_MUAY_THAI)}
            rel="noopener"
            target="_blank"
          >
            <span className="kt-address__name">{MALMO_MUAY_THAI.name}</span>
            <span className="kt-address__street">
              <span>{MALMO_MUAY_THAI.address}</span>
              <span>{MALMO_MUAY_THAI.city}</span>
            </span>
            <span className="kt-address__go">{m.calendar_map_link()}</span>
          </a>
        </div>
        <figure className="kt-photo">
          <KineticPhoto className="kt-photo__img kt-photo__img--gym" photo={photos.padsMirror} />
        </figure>
        <div className="kt-community">
          <h3 className="kt-h3">{m.community_title()}</h3>
          <p className="kt-community__body">{m.community_body()}</p>
          <a className="kt-btn" href={INSTAGRAM_URL} rel="noreferrer" target="_blank">
            {m.design_kinetic_instagram_handle({ handle: INSTAGRAM_HANDLE })}
          </a>
        </div>
      </div>
    </KineticRound>
  );
}
