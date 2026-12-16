import type { CourseKind, CourseVenue } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { MapsLink, NoirIcon, NoirLogo, NoirPhoto } from "@/components/designs/noir/noir-ui";
import { bookingTerms } from "@/lib/booking-terms";
import { photos } from "@/lib/photos";
import type { Photo } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

const SECTION = "mx-auto max-w-[76rem] px-5 sm:px-8 lg:px-10";

type Way = {
  readonly cta: string;
  readonly href: string;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly line: () => string;
  readonly photo: Photo;
  readonly title: () => string;
};

/** Where a class card leads, and what its button says. */
type ClassLink = {
  readonly cta: string;
  readonly href: string;
};

type WaysProps = {
  readonly classLink: ClassLink;
};

/** The three ways to train with Sofie. The two classes share a link; personal training goes to her inbox. */
export function NoirWays(props: WaysProps) {
  const ways: ReadonlyArray<Way> = [
    {
      ...props.classLink,
      imageClassName: "object-[35%_62%]",
      line: m.design_noir_way_mamma_line,
      photo: photos.crawlTogether,
      title: m.course_kind_mammatraning,
    },
    {
      ...props.classLink,
      imageClassName: "object-[50%_58%]",
      line: m.design_noir_way_tjej_line,
      photo: photos.guardUp,
      title: m.design_noir_way_tjej_title,
    },
    {
      cta: m.pt_cta(),
      href: MAILTO,
      imageClassName: "object-[70%_30%]",
      line: m.design_noir_way_pt_line,
      photo: photos.padsMural,
      title: m.pt_title,
    },
  ];
  return (
    <section aria-label={m.design_noir_ways_label()}>
      <ul className="grid gap-0.5 bg-(--noir-bone) md:grid-cols-3">
        {ways.map((way) => (
          <li className="bg-(--noir-black)" key={way.title()}>
            <a className="noir-way" href={way.href}>
              <NoirPhoto
                className=""
                eager={false}
                imageClassName={way.imageClassName}
                photo={way.photo}
              />
              <h2 className="noir-way__title">{way.title()}</h2>
              <p className="mt-2 max-w-[15rem]">{way.line()}</p>
              <span className="noir-button mt-5">
                {way.cta}
                <NoirIcon className="size-4" name="arrow" />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Value = {
  readonly icon: "growth" | "heart" | "people" | "weight";
  readonly label: () => string;
};

const values = [
  { icon: "people", label: m.design_noir_value_community },
  { icon: "heart", label: m.design_noir_value_confidence },
  { icon: "weight", label: m.design_noir_value_levels },
  { icon: "growth", label: m.design_noir_value_growth },
] as const satisfies ReadonlyArray<Value>;

/** What you get out of it, as four signs in a row. */
export function NoirValues() {
  return (
    <section className="noir-light noir-light--blush">
      <ul className={`${SECTION} grid grid-cols-2 gap-y-8 py-9 lg:grid-cols-4 lg:py-7`}>
        {values.map((value) => (
          <li
            className="flex flex-col items-center gap-2.5 px-3 text-center lg:border-l lg:border-(--noir-line) lg:first:border-l-0"
            key={value.icon}
          >
            <NoirIcon className="size-9" name={value.icon} />
            <span className="noir-caps max-w-[11rem] text-[0.75rem]">{value.label()}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Pillar = {
  readonly body: () => string;
  readonly title: () => string;
};

const pillars = [
  { body: m.pillar_technique_body, title: m.pillar_technique },
  { body: m.pillar_strength_body, title: m.pillar_strength },
  { body: m.pillar_cardio_body, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, title: m.pillar_mobility },
] as const satisfies ReadonlyArray<Pillar>;

const bring = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

/** Where each class's "Till kursen" leads: its course on the page, or `null` for no link. */
export type TrainingCourseLinks = Readonly<Record<CourseKind, string | null>>;

type TrainingProps = {
  /** What the page says about bringing a baby. */
  readonly babies: string;
  readonly courseLinks: TrainingCourseLinks;
  readonly venue: CourseVenue;
};

type TrainingClass = {
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly kind: CourseKind;
  /** Sofie's words about the class, a paragraph each; the last ones in a softer colour. */
  readonly paragraphs: ReadonlyArray<() => string>;
  readonly photo: Photo;
  readonly title: () => string;
};

const trainingClasses = [
  {
    imageClassName: "object-[50%_45%]",
    kind: "mammatraning",
    paragraphs: [m.training_body, m.training_goal],
    photo: photos.padsAndBaby,
    title: m.course_kind_mammatraning,
  },
  {
    imageClassName: "object-[50%_50%]",
    kind: "tjejtraning",
    paragraphs: [
      m.training_tjej_body,
      m.training_tjej_listen,
      m.training_tjej_goal,
      m.training_tjej_no_babies,
    ],
    photo: photos.bodyKick,
    title: m.course_kind_tjejtraning,
  },
] as const satisfies ReadonlyArray<TrainingClass>;

type TrainingClassProps = {
  readonly courseHref: string | null;
  readonly training: TrainingClass;
};

/** One class: its photo, its name, and how it trains, in Sofie's words. */
function TrainingClassBlock(props: TrainingClassProps) {
  const [first, ...rest] = props.training.paragraphs;
  return (
    <article aria-labelledby={`training-${props.training.kind}`}>
      <NoirPhoto
        className="aspect-[4/3] w-full"
        eager={false}
        imageClassName={props.training.imageClassName}
        photo={props.training.photo}
      />
      <h3
        className="noir-head mt-6 text-[2rem] sm:text-[2.25rem]"
        id={`training-${props.training.kind}`}
      >
        {props.training.title()}
      </h3>
      {first === undefined ? null : <p className="mt-4">{first()}</p>}
      {rest.map((paragraph) => (
        <p className="noir-ash mt-3" key={paragraph()}>
          {paragraph()}
        </p>
      ))}
      {props.courseHref === null ? null : (
        <a className="noir-button noir-button--line mt-6" href={props.courseHref}>
          {m.training_course_cta()}
          <NoirIcon className="size-4" name="arrow" />
        </a>
      )}
    </article>
  );
}

/** How each class trains, side by side, then their four parts, and what coming with a baby looks like. */
export function NoirTraining(props: TrainingProps) {
  return (
    <section className="noir-light" id="training">
      <div className={`${SECTION} py-20 sm:py-28`}>
        <p className="noir-caps">{m.nav_training()}</p>
        <h2 className="noir-head noir-h2 mt-3">{m.design_noir_training_title()}</h2>
        <div className="mt-10 grid gap-14 md:grid-cols-2 lg:mt-14 lg:gap-20">
          {trainingClasses.map((training) => (
            <TrainingClassBlock
              courseHref={props.courseLinks[training.kind]}
              key={training.kind}
              training={training}
            />
          ))}
        </div>

        <dl className="mt-16 grid gap-x-10 gap-y-8 border-t border-(--noir-line) pt-10 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4">
          {pillars.map((pillar) => (
            <div key={pillar.title()}>
              <dt className="noir-head text-[1.75rem]">{pillar.title()}</dt>
              <dd className="noir-ash mt-2 text-base">{pillar.body()}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-16 grid gap-x-16 gap-y-12 border-t border-(--noir-line) pt-10 lg:mt-24 lg:grid-cols-3">
          <div>
            <h3 className="noir-head text-[1.75rem]">{m.babies_title()}</h3>
            <p className="noir-ash mt-3 text-base">{props.babies}</p>
          </div>
          <div>
            <h3 className="noir-head text-[1.75rem]">{m.bring_title()}</h3>
            <p className="noir-ash mt-3 text-base">{m.bring_intro()}</p>
            <ul className="mt-3 text-base">
              {bring.map((item) => (
                <li className="border-t border-(--noir-line) py-2" key={item()}>
                  {item()}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="noir-head text-[1.75rem]">{m.venue_title()}</h3>
            <p className="noir-ash mt-3 text-base">{m.venue_body()}</p>
            <MapsLink className="mt-4 inline-block text-base" venue={props.venue} />
          </div>
        </div>
      </div>
    </section>
  );
}

const words = [
  m.design_noir_word_training,
  m.design_noir_word_community,
  m.design_noir_word_confidence,
  m.design_noir_word_strength,
  m.design_noir_word_balance,
] as const satisfies ReadonlyArray<() => string>;

/**
 * "Mer än bara träning": Sofie in her own words on paper, her portrait in
 * the middle, and the handwritten line on blush with the five words under it.
 */
export function NoirAbout() {
  return (
    <section className="noir-light noir-light--paper" id="about">
      <div className="grid lg:grid-cols-[1.25fr_1fr_0.75fr]">
        <div className="px-5 py-16 sm:px-8 sm:py-20 lg:py-24 lg:pr-12 lg:pl-[max(2.5rem,calc((100vw-76rem)/2+2.5rem))]">
          <p className="noir-caps">{m.design_noir_about_kicker()}</p>
          <h2 className="noir-head noir-h2 mt-3">{m.design_noir_about_title()}</h2>
          <p className="mt-6 font-medium">{m.about_title()}</p>
          <p className="mt-2 max-w-[34rem]">{m.about_body()}</p>
        </div>
        <NoirPhoto
          className="aspect-[4/3] lg:aspect-auto lg:min-h-[30rem]"
          eager={false}
          imageClassName="object-[22%_38%]"
          photo={photos.sofieSelfie}
        />
        <div className="flex flex-col items-center justify-center bg-(--noir-blush) px-6 py-14 text-center lg:py-10">
          <p className="noir-script max-w-[14rem] -rotate-6 text-[2.35rem]">
            {m.design_noir_quote()}
          </p>
          <NoirIcon className="mt-5 size-8" name="heart" />
          <ul className="noir-caps mt-7 grid gap-1.5 border-t border-(--noir-line) pt-7">
            {words.map((word) => (
              <li key={word()}>{word()}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className={`${SECTION} grid gap-x-20 gap-y-10 py-14 lg:grid-cols-2 lg:py-20`}>
        <div className="max-w-[32rem]">
          <h3 className="noir-head text-[1.75rem]">{m.pt_title()}</h3>
          <p className="noir-ash mt-3 text-base">{m.pt_body()}</p>
          <a className="noir-button noir-button--line mt-5" href={MAILTO}>
            {m.pt_cta()}
            <NoirIcon className="size-4" name="arrow" />
          </a>
        </div>
        <div className="max-w-[32rem]">
          <h3 className="noir-head text-[1.75rem]">{m.community_title()}</h3>
          <p className="noir-ash mt-3 text-base">{m.community_body()}</p>
          <a className="noir-button noir-button--line mt-5" href={INSTAGRAM_URL}>
            {m.design_noir_instagram({ handle: INSTAGRAM_HANDLE })}
            <NoirIcon className="size-4" name="arrow" />
          </a>
        </div>
      </div>
    </section>
  );
}

type Faq = {
  readonly answer: () => string;
  readonly question: () => string;
};

const faqs = [
  { answer: m.faq_experience_a, question: m.faq_experience_q },
  { answer: m.faq_postpartum_a, question: m.faq_postpartum_q },
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_tjej_baby_a, question: m.faq_tjej_baby_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

type FoldProps = {
  readonly children: ReactNode;
  readonly title: string;
};

function Fold(props: FoldProps) {
  return (
    <details className="noir-fold">
      <summary>
        <span>{props.title}</span>
        <span aria-hidden="true" className="noir-fold__sign" />
      </summary>
      <div className="noir-ash pr-8 pb-6">{props.children}</div>
    </details>
  );
}

/** The questions, with the booking terms as the last one. */
export function NoirFaq() {
  return (
    <section className="noir-light" id="faq">
      <div className={`${SECTION} grid gap-10 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20`}>
        <h2 className="noir-head noir-h2">{m.faq_title()}</h2>
        <div className="border-t border-(--noir-line)">
          {faqs.map((faq) => (
            <Fold key={faq.question()} title={faq.question()}>
              <p>{faq.answer()}</p>
            </Fold>
          ))}
          <Fold title={m.terms_title()}>
            <ol className="grid list-decimal gap-3 pl-5">
              {bookingTerms.mammatraning.map((term) => (
                <li key={term()}>{term()}</li>
              ))}
            </ol>
          </Fold>
        </div>
      </div>
    </section>
  );
}

type Step = {
  readonly body: string;
  readonly title: string;
};

type NextProps = {
  /** Where "Boka din träning nu" leads: the courses, or an email to Sofie. */
  readonly bookHref: string;
  /** How you book, as the second step says it: on the page, or by writing to Sofie. */
  readonly bookStep: string;
  readonly venue: CourseVenue;
};

/** The last push: three steps over the pads and the baby toys, then how to reach Sofie. */
export function NoirNext(props: NextProps) {
  const steps: ReadonlyArray<Step> = [
    { body: m.design_noir_step_choose_body(), title: m.design_noir_step_choose() },
    { body: props.bookStep, title: m.design_noir_step_book() },
    { body: m.design_noir_step_come_body(), title: m.design_noir_step_come() },
  ];
  return (
    <section className="noir-next" id="contact">
      <NoirPhoto
        className="noir-photo--toned"
        eager={false}
        imageClassName="object-[50%_45%]"
        photo={photos.padsAndToys}
      />
      <div className={`${SECTION} py-20 sm:py-28`}>
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-20">
          <div className="max-w-[32rem]">
            <h2 className="noir-head noir-h2">{m.design_noir_next_title()}</h2>
            <p className="mt-5">{m.design_noir_next_body()}</p>
            <a className="noir-button mt-7" href={props.bookHref}>
              {m.design_noir_next_cta()}
              <NoirIcon className="size-4" name="arrow" />
            </a>
          </div>
          <ol className="grid gap-7">
            {steps.map((step, index) => (
              <li className="flex items-center gap-5" key={step.title}>
                <span aria-hidden="true" className="noir-step__number">
                  {index + 1}
                </span>
                <span>
                  <span className="noir-caps block font-semibold">{step.title}</span>
                  <span className="block text-base">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-16 grid gap-x-16 gap-y-8 border-t border-(--noir-line) pt-10 sm:grid-cols-3 lg:mt-24">
          <div>
            <h3 className="noir-caps text-(--noir-blush)">{m.contact_email_label()}</h3>
            <a className="noir-link mt-1 inline-flex min-h-11 items-center text-lg" href={MAILTO}>
              {CONTACT_EMAIL}
            </a>
          </div>
          <div>
            <h3 className="noir-caps text-(--noir-blush)">{m.contact_instagram_label()}</h3>
            <a
              className="noir-link mt-1 inline-flex min-h-11 items-center text-lg"
              href={INSTAGRAM_URL}
            >
              {m.design_noir_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </div>
          <div>
            <h3 className="noir-caps text-(--noir-blush)">{m.course_where()}</h3>
            <MapsLink className="mt-3 inline-block text-lg" venue={props.venue} />
          </div>
        </div>
      </div>
    </section>
  );
}

export function NoirFooter() {
  return (
    <footer className="border-t border-(--noir-line)">
      <div
        className={`${SECTION} flex flex-col items-center gap-6 py-12 text-center md:flex-row md:justify-between md:text-left`}
      >
        <NoirLogo className="w-[13rem]" />
        <div className="noir-ash space-y-1 text-[0.9375rem] md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.photos_note()}</p>
        </div>
      </div>
    </footer>
  );
}
