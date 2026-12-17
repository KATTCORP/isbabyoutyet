import type { CourseKind, CourseVenue } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { cn } from "@workspace/ui/lib/utils";

import {
  BUTTON,
  CAPS,
  FOLD,
  FOLD_SUMMARY,
  FoldSign,
  HEADING,
  LINE_BUTTON,
  LineIcon,
  MapsLink,
  PhotoFrame,
  SECTION_HEADING,
  TEXT_LINK,
} from "@/components/site-ui";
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
export function Ways(props: WaysProps) {
  const ways: ReadonlyArray<Way> = [
    {
      ...props.classLink,
      imageClassName: "object-[35%_62%]",
      line: m.home_way_mamma_line,
      photo: photos.crawlTogether,
      title: m.course_kind_mammatraning,
    },
    {
      ...props.classLink,
      imageClassName: "object-[50%_58%]",
      line: m.home_way_tjej_line,
      photo: photos.guardUp,
      title: m.home_way_tjej_title,
    },
    {
      cta: m.pt_cta(),
      href: MAILTO,
      imageClassName: "object-[70%_30%]",
      line: m.home_way_pt_line,
      photo: photos.padsMural,
      title: m.pt_title,
    },
  ];
  return (
    <section aria-label={m.home_ways_label()}>
      <ul className="grid gap-0.5 bg-bone md:grid-cols-3">
        {ways.map((way) => (
          <li className="bg-background" key={way.title()}>
            <a
              className="group relative isolate flex min-h-[19rem] flex-col items-center justify-end overflow-hidden px-5 py-7 text-center md:min-h-[26rem] md:px-6 md:py-9"
              href={way.href}
            >
              <PhotoFrame
                className="way-photo-shade absolute inset-0 -z-1"
                eager={false}
                imageClassName={cn(
                  "transition-transform duration-500 ease-[ease] motion-safe:group-hover:scale-[1.03]",
                  way.imageClassName,
                )}
                photo={way.photo}
              />
              <h2 className="text-[1.375rem] leading-[1.2] font-semibold tracking-[0.08em] uppercase">
                {way.title()}
              </h2>
              <p className="mt-2 max-w-[15rem]">{way.line()}</p>
              <span className={cn(BUTTON, "mt-5 group-hover:bg-primary-hover")}>
                {way.cta}
                <LineIcon className="size-4" name="arrow" />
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
  { icon: "people", label: m.home_value_community },
  { icon: "heart", label: m.home_value_confidence },
  { icon: "weight", label: m.home_value_levels },
  { icon: "growth", label: m.home_value_growth },
] as const satisfies ReadonlyArray<Value>;

/** What you get out of it, as four signs in a row. */
export function Values() {
  return (
    <section className="surface-blush">
      <ul className={`${SECTION} grid grid-cols-2 gap-y-8 py-9 lg:grid-cols-4 lg:py-7`}>
        {values.map((value) => (
          <li
            className="flex flex-col items-center gap-2.5 px-3 text-center lg:border-l lg:border-border lg:first:border-l-0"
            key={value.icon}
          >
            <LineIcon className="size-9" name={value.icon} />
            <span className={cn(CAPS, "max-w-[11rem]")}>{value.label()}</span>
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
      <PhotoFrame
        className="aspect-[4/3] w-full"
        eager={false}
        imageClassName={props.training.imageClassName}
        photo={props.training.photo}
      />
      <h3
        className={`${HEADING} mt-6 text-[2rem] sm:text-[2.25rem]`}
        id={`training-${props.training.kind}`}
      >
        {props.training.title()}
      </h3>
      {first === undefined ? null : <p className="mt-4">{first()}</p>}
      {rest.map((paragraph) => (
        <p className="mt-3 text-muted-foreground" key={paragraph()}>
          {paragraph()}
        </p>
      ))}
      {props.courseHref === null ? null : (
        <a className={cn(LINE_BUTTON, "mt-6")} href={props.courseHref}>
          {m.training_course_cta()}
          <LineIcon className="size-4" name="arrow" />
        </a>
      )}
    </article>
  );
}

/** How each class trains, side by side, then their four parts, and what coming with a baby looks like. */
export function Training(props: TrainingProps) {
  return (
    <section className="surface-cream" id="training">
      <div className={`${SECTION} py-20 sm:py-28`}>
        <p className={CAPS}>{m.nav_training()}</p>
        <h2 className={`${HEADING} ${SECTION_HEADING} mt-3`}>{m.home_training_title()}</h2>
        <div className="mt-10 grid gap-14 md:grid-cols-2 lg:mt-14 lg:gap-20">
          {trainingClasses.map((training) => (
            <TrainingClassBlock
              courseHref={props.courseLinks[training.kind]}
              key={training.kind}
              training={training}
            />
          ))}
        </div>

        <dl className="mt-16 grid gap-x-10 gap-y-8 border-t border-border pt-10 sm:grid-cols-2 lg:mt-24 lg:grid-cols-4">
          {pillars.map((pillar) => (
            <div key={pillar.title()}>
              <dt className={`${HEADING} text-[1.75rem]`}>{pillar.title()}</dt>
              <dd className="mt-2 text-base text-muted-foreground">{pillar.body()}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-16 grid gap-x-16 gap-y-12 border-t border-border pt-10 lg:mt-24 lg:grid-cols-3">
          <div>
            <h3 className={`${HEADING} text-[1.75rem]`}>{m.babies_title()}</h3>
            <p className="mt-3 text-base text-muted-foreground">{props.babies}</p>
          </div>
          <div>
            <h3 className={`${HEADING} text-[1.75rem]`}>{m.bring_title()}</h3>
            <p className="mt-3 text-base text-muted-foreground">{m.bring_intro()}</p>
            <ul className="mt-3 text-base">
              {bring.map((item) => (
                <li className="border-t border-border py-2" key={item()}>
                  {item()}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className={`${HEADING} text-[1.75rem]`}>{m.venue_title()}</h3>
            <p className="mt-3 text-base text-muted-foreground">{m.venue_body()}</p>
            <MapsLink className="mt-4 inline-block text-base" venue={props.venue} />
          </div>
        </div>
      </div>
    </section>
  );
}

const words = [
  m.home_word_training,
  m.home_word_community,
  m.home_word_confidence,
  m.home_word_strength,
  m.home_word_balance,
] as const satisfies ReadonlyArray<() => string>;

/**
 * "Mer än bara träning": Sofie in her own words on paper, her portrait in
 * the middle, and the handwritten line on blush with the five words under it.
 */
export function About() {
  return (
    <section className="surface-paper" id="about">
      <div className="grid lg:grid-cols-[1.25fr_1fr_0.75fr]">
        <div className="px-5 py-16 sm:px-8 sm:py-20 lg:py-24 lg:pr-12 lg:pl-[max(2.5rem,calc((100vw-76rem)/2+2.5rem))]">
          <p className={CAPS}>{m.home_about_kicker()}</p>
          <h2 className={`${HEADING} ${SECTION_HEADING} mt-3`}>{m.home_about_title()}</h2>
          <p className="mt-6 font-medium">{m.about_title()}</p>
          <p className="mt-2 max-w-[34rem]">{m.about_body()}</p>
        </div>
        <PhotoFrame
          className="aspect-[4/3] lg:aspect-auto lg:min-h-[30rem]"
          eager={false}
          imageClassName="object-[22%_38%]"
          photo={photos.sofieSelfie}
        />
        <div className="flex flex-col items-center justify-center bg-blush px-6 py-14 text-center lg:py-10">
          <p className="max-w-[14rem] -rotate-6 font-script text-[2.35rem] leading-[1.05] font-normal">
            {m.home_quote()}
          </p>
          <LineIcon className="mt-5 size-8" name="heart" />
          <ul className={cn(CAPS, "mt-7 grid gap-1.5 border-t border-border pt-7")}>
            {words.map((word) => (
              <li key={word()}>{word()}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className={`${SECTION} grid gap-x-20 gap-y-10 py-14 lg:grid-cols-2 lg:py-20`}>
        <div className="max-w-[32rem]">
          <h3 className={`${HEADING} text-[1.75rem]`}>{m.pt_title()}</h3>
          <p className="mt-3 text-base text-muted-foreground">{m.pt_body()}</p>
          <a className={cn(LINE_BUTTON, "mt-5")} href={MAILTO}>
            {m.pt_cta()}
            <LineIcon className="size-4" name="arrow" />
          </a>
        </div>
        <div className="max-w-[32rem]">
          <h3 className={`${HEADING} text-[1.75rem]`}>{m.community_title()}</h3>
          <p className="mt-3 text-base text-muted-foreground">{m.community_body()}</p>
          <a className={cn(LINE_BUTTON, "mt-5")} href={INSTAGRAM_URL}>
            {m.instagram_follow({ handle: INSTAGRAM_HANDLE })}
            <LineIcon className="size-4" name="arrow" />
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
    <details className={FOLD}>
      <summary className={FOLD_SUMMARY}>
        <span>{props.title}</span>
        <FoldSign />
      </summary>
      <div className="pr-8 pb-6 text-muted-foreground">{props.children}</div>
    </details>
  );
}

/** The questions, with the booking terms as the last one. */
export function Faq() {
  return (
    <section className="surface-cream" id="faq">
      <div className={`${SECTION} grid gap-10 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20`}>
        <h2 className={`${HEADING} ${SECTION_HEADING}`}>{m.faq_title()}</h2>
        <div className="border-t border-border">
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
export function NextStep(props: NextProps) {
  const steps: ReadonlyArray<Step> = [
    { body: m.home_step_choose_body(), title: m.home_step_choose() },
    { body: props.bookStep, title: m.home_step_book() },
    { body: m.home_step_come_body(), title: m.home_step_come() },
  ];
  return (
    <section className="relative isolate overflow-clip" id="contact">
      {/* Only this still life is toned and darkened, so the words on it read. */}
      <PhotoFrame
        className="absolute inset-0 -z-1 after:absolute after:inset-0 after:bg-night/66"
        eager={false}
        imageClassName="object-[50%_45%] filter-[grayscale(0.82)_sepia(0.32)_saturate(1.25)_contrast(1.1)_brightness(0.84)]"
        photo={photos.padsAndToys}
      />
      <div className={`${SECTION} py-20 sm:py-28`}>
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-20">
          <div className="max-w-[32rem]">
            <h2 className={`${HEADING} ${SECTION_HEADING}`}>{m.home_next_title()}</h2>
            <p className="mt-5">{m.home_next_body()}</p>
            <a className={cn(BUTTON, "mt-7")} href={props.bookHref}>
              {m.home_next_cta()}
              <LineIcon className="size-4" name="arrow" />
            </a>
          </div>
          <ol className="grid gap-7">
            {steps.map((step, index) => (
              <li className="flex items-center gap-5" key={step.title}>
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-bone text-[1.125rem] leading-none"
                >
                  {index + 1}
                </span>
                <span>
                  <span className={cn(CAPS, "block")}>{step.title}</span>
                  <span className="block text-base">{step.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-16 grid gap-x-16 gap-y-8 border-t border-border pt-10 sm:grid-cols-3 lg:mt-24">
          <div>
            <h3 className={cn(CAPS, "text-blush")}>{m.contact_email_label()}</h3>
            <a
              className={cn(TEXT_LINK, "mt-1 inline-flex min-h-11 items-center text-lg")}
              href={MAILTO}
            >
              {CONTACT_EMAIL}
            </a>
          </div>
          <div>
            <h3 className={cn(CAPS, "text-blush")}>{m.contact_instagram_label()}</h3>
            <a
              className={cn(TEXT_LINK, "mt-1 inline-flex min-h-11 items-center text-lg")}
              href={INSTAGRAM_URL}
            >
              {m.instagram_handle_label({ handle: INSTAGRAM_HANDLE })}
            </a>
          </div>
          <div>
            <h3 className={cn(CAPS, "text-blush")}>{m.course_where()}</h3>
            <MapsLink className="mt-3 inline-block text-lg" venue={props.venue} />
          </div>
        </div>
      </div>
    </section>
  );
}
