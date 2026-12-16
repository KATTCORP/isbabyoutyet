import type { CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { BookLink } from "@/components/book-link";
import { lowestPriceByKind, nextOpenCourse } from "@/components/designs/nest/nest-courses";
import { NestIcon, NestPhoto } from "@/components/designs/nest/nest-ui";
import { courseKindLabel, localized, priceLabel } from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestFirstTimeProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
  readonly venue: CourseVenue;
};

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

/** The solid disc behind a step's picture. */
type StepDisc = "oat" | "peach" | "sage";

const stepDisc = {
  oat: "[--nest-step-disc:var(--nest-oat)]",
  peach: "[--nest-step-disc:var(--nest-peach)]",
  sage: "[--nest-step-disc:var(--nest-sage)]",
} as const satisfies Record<StepDisc, string>;

type StepProps = {
  readonly answer: string;
  /** The calm detail under the answer. */
  readonly children: ReactNode;
  readonly number: number;
  readonly question: string;
  /** The picture side: a photo disc, or discs that carry the answer themselves. */
  readonly visual: ReactNode;
};

/** One worry: a big numeral, her question, Sofie's short answer, then the detail. */
function Step(props: StepProps) {
  return (
    <li className="nest-step">
      <div>
        <span aria-hidden="true" className="nest-numeral">
          {props.number}
        </span>
        <h3 className="nest-question">{props.question}</h3>
        <p className="nest-answer">{props.answer}</p>
        <div className="nest-step__detail">{props.children}</div>
      </div>
      {props.visual}
    </li>
  );
}

type StepPhotoProps = {
  /** Sofie's own line about what the picture shows. */
  readonly caption: string;
  readonly children: ReactNode;
  readonly disc: StepDisc;
};

/** One picture from a real class, in a tall capsule on its colour disc, with Sofie's caption under it. */
function StepVisual(props: StepPhotoProps) {
  return (
    <figure className={`nest-step__visual ${stepDisc[props.disc]}`}>
      <div className="relative">{props.children}</div>
      <figcaption className="nest-step__caption">{props.caption}</figcaption>
    </figure>
  );
}

/**
 * "First time?": what a new mum actually worries about, asked out loud and
 * answered by Sofie, in the order she worries about it. Beside each answer
 * is the proof, a photo from a real class: the babies' blanket next to the
 * pad work, pads over a baby on the mat, what lies on the mat, Sofie with
 * someone's baby on her arm, the babies at the tyres. The questions are the
 * design; the last answer hands her over to the courses.
 */
export function NestFirstTime(props: NestFirstTimeProps) {
  const prices = lowestPriceByKind(props.courses);
  const next = nextOpenCourse(props.courses);
  return (
    <section
      className="relative isolate mx-auto max-w-[82rem] px-4 py-20 sm:px-6 sm:py-28 lg:px-8"
      id="first-time"
    >
      <div className="grid gap-x-20 gap-y-5 lg:grid-cols-[auto_minmax(0,34rem)] lg:items-end lg:justify-between">
        <h2 className="nest-display nest-h2 lg:whitespace-nowrap">
          {m.design_nest_nav_first_time()}
        </h2>
        <div className="lg:pb-2">
          <p className="text-2xl leading-tight font-bold text-(--nest-forest) sm:text-3xl">
            {m.design_nest_first_title()}
          </p>
          <p className="mt-4 max-w-[34rem]">{m.design_nest_first_intro()}</p>
        </div>
      </div>

      <ol className="nest-steps mt-16 lg:mt-24" role="list">
        <Step
          answer={m.design_nest_step_baby_a()}
          number={1}
          question={m.design_nest_step_baby_q()}
          visual={
            <StepVisual caption={m.design_nest_step_baby_caption()} disc="peach">
              <NestPhoto
                className="aspect-[3/4] w-full"
                eager={false}
                imageClassName="object-[50%_55%]"
                photo={photos.playmat}
              />
            </StepVisual>
          }
        >
          <p>{m.design_nest_step_baby_body()}</p>
        </Step>

        <Step
          answer={m.design_nest_step_adapted_a()}
          number={2}
          question={m.design_nest_step_adapted_q()}
          visual={
            <StepVisual caption={m.design_nest_step_adapted_caption()} disc="sage">
              <NestPhoto
                className="aspect-[3/4] w-full"
                eager={false}
                imageClassName="object-bottom"
                photo={photos.padsOverBaby}
              />
            </StepVisual>
          }
        >
          <p>{m.design_nest_step_adapted_body()}</p>
        </Step>

        <Step
          answer={m.design_nest_step_bring_a()}
          number={3}
          question={m.design_nest_step_bring_q()}
          visual={
            <StepVisual caption={m.design_nest_step_bring_caption()} disc="oat">
              <NestPhoto
                className="aspect-[3/4] w-full"
                eager={false}
                imageClassName="object-[50%_58%]"
                photo={photos.padsAndToys}
              />
            </StepVisual>
          }
        >
          <p>{m.bring_intro()}</p>
          <h4 className="mt-5 font-bold">{m.bring_title()}</h4>
          <ul className="mt-2 grid gap-2">
            {bringItems.map((item) => (
              <li className="flex items-start gap-3" key={item()}>
                <span className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-(--nest-forest-deep) text-(--nest-cream)">
                  <NestIcon className="size-3.5" name="check" />
                </span>
                {item()}
              </li>
            ))}
          </ul>
        </Step>

        <Step
          answer={m.design_nest_step_venue_a()}
          number={4}
          question={m.design_nest_step_venue_q()}
          visual={
            <StepVisual caption={m.design_nest_step_venue_caption()} disc="sage">
              <NestPhoto
                className="aspect-[3/4] w-full"
                eager={false}
                imageClassName="object-[50%_40%]"
                photo={photos.babyOnHip}
              />
              <a
                aria-label={m.design_nest_maps_label({ place: props.venue.name })}
                className="nest-maps-disc"
                href={googleMapsUrl(props.venue)}
                rel="noopener"
                target="_blank"
              >
                <NestIcon className="mb-1 size-6 text-(--nest-peach)" name="pin" />
                <span className="font-bold">{props.venue.name}</span>
                <span>{props.venue.address}</span>
                <span>{props.venue.city}</span>
              </a>
            </StepVisual>
          }
        >
          <p>{m.design_nest_step_venue_body()}</p>
          <p className="mt-4">
            <a
              className="nest-link inline-flex min-h-11 items-center"
              href={googleMapsUrl(props.venue)}
              rel="noopener"
              target="_blank"
            >
              {m.calendar_map_link()}
            </a>
          </p>
        </Step>

        <Step
          answer={m.design_nest_step_cost_a()}
          number={5}
          question={m.design_nest_step_cost_q()}
          visual={
            prices.length === 0 ? null : (
              <ul className="nest-prices nest-step__visual nest-step__visual--plain nest-step__visual--wide">
                {prices.map((price) => (
                  <li className="nest-price-disc" key={price.kind}>
                    <span className="font-bold">{courseKindLabel(price.kind)}</span>
                    <span>{m.design_nest_from()}</span>
                    <span className="nest-price-disc__amount">
                      {priceLabel(price.amountSek, props.locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )
          }
        >
          <p>{m.design_nest_step_cost_body()}</p>
        </Step>

        <Step
          answer={m.design_nest_step_book_a()}
          number={6}
          question={m.design_nest_step_book_q()}
          visual={
            <StepVisual caption={m.design_nest_step_book_caption()} disc="peach">
              <NestPhoto
                className="aspect-[3/4] w-full"
                eager={false}
                imageClassName="object-[50%_20%]"
                photo={photos.tyreBabies}
              />
            </StepVisual>
          }
        >
          <p>{m.design_nest_step_book_body()}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {next === null ? null : (
              <BookLink ariaLabel={null} className="nest-button nest-button--forest" course={next}>
                {m.design_nest_book_course({ course: localized(next.title, props.locale) })}
                <NestIcon className="size-5 shrink-0" name="arrow" />
              </BookLink>
            )}
            <a className="nest-button nest-button--outline" href="#courses">
              {m.design_nest_step_book_cta()}
            </a>
          </div>
        </Step>
      </ol>
    </section>
  );
}
