import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import {
  ZineArrowRight,
  ZineCheck,
  ZineHeart,
  ZinePin,
  ZineScissors,
  ZineStar,
  ZineSun,
  ZineUnderline,
} from "@/components/designs/zine/zine-doodles";
import { ZINE_PAGES, anchorHref } from "@/components/designs/zine/zine-pages";
import { Overprint, SectionHeading, Tape, ZinePhoto } from "@/components/designs/zine/zine-ui";
import { ReelVideo } from "@/components/reel-video";
import { googleMapsUrl } from "@/lib/maps";
import { photos, reels } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

type FirstTimeAnswer = {
  readonly note: () => string;
  readonly title: () => string;
};

const firstTimeAnswers = [
  { note: m.design_zine_first_babies_note, title: m.design_zine_first_babies },
  { note: m.design_zine_first_beginner_note, title: m.design_zine_first_beginner },
  { note: m.design_zine_first_adapted_note, title: m.design_zine_first_adapted },
  { note: m.design_zine_first_gear_note, title: m.design_zine_first_gear },
] as const satisfies ReadonlyArray<FirstTimeAnswer>;

/**
 * Right after the cover: Sofie's line to a new mum, and a notebook page that
 * ticks off what she is wondering before she dares to book.
 */
export function ZineFirstTime() {
  return (
    <section className="mx-auto grid max-w-6xl gap-x-14 gap-y-14 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:pt-10">
      <div>
        <p className="zine-marker max-w-md text-[1.85rem] leading-[1.15] text-(--zine-blue) sm:text-[2.4rem]">
          {m.tagline_body()}
        </p>
        <div className="zine-print relative mt-9 ml-auto w-56 rotate-3 p-2 pb-8 sm:w-64 lg:mr-6">
          <Tape className="-top-3 left-1/2 -translate-x-1/2 -rotate-6" />
          <ZinePhoto
            className="aspect-[2/3] [&_img]:object-[50%_58%]"
            eager={false}
            photo={photos.weightsToddler}
            tone="print"
          />
        </div>
      </div>

      <div className="zine-ruled zine-offset relative rotate-1 py-8 pr-5 pl-14 sm:pr-9 sm:pl-16">
        <Tape className="-top-3 left-10 -rotate-6" />
        <Tape className="zine-tape--pink -top-2 right-8 rotate-[8deg]" />
        <h2 className="font-display text-[2.75rem] leading-none text-(--zine-blue) uppercase sm:text-6xl">
          <span className="zine-highlight">{m.design_zine_first_title()}</span>
        </h2>
        <ul className="mt-5 grid gap-5">
          {firstTimeAnswers.map((answer) => (
            <li className="relative" key={answer.title()}>
              <ZineCheck className="absolute top-0 -left-11 size-8 text-(--zine-blue) sm:-left-12 sm:size-9" />
              <p className="zine-marker text-[1.6rem] leading-[1.15] sm:text-[1.75rem]">
                {answer.title()}
              </p>
              <p className="mt-1 leading-relaxed">{answer.note()}</p>
            </li>
          ))}
        </ul>
        <a
          className="zine-marker mt-6 inline-flex min-h-11 items-center gap-2 text-xl text-(--zine-blue) underline decoration-(--zine-pink) decoration-4 underline-offset-[6px] hover:decoration-(--zine-blue)"
          href={anchorHref("faq")}
        >
          {m.design_zine_first_more()}
          <ZineArrowRight className="h-4 w-7" />
        </a>
      </div>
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

export function ZineTraining() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20" id="training">
      <div className="grid gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
        <SectionHeading page={ZINE_PAGES.training} title={m.training_title()}>
          <p className="mt-6 max-w-xl text-lg leading-relaxed">{m.training_body()}</p>
          <p className="mt-5 max-w-xl text-lg leading-relaxed font-semibold">
            <span className="zine-highlight">{m.training_goal()}</span>
          </p>
        </SectionHeading>
        <div className="relative mx-auto w-[86%] max-w-md lg:mr-8 lg:w-full">
          <ZineTelly />
          <div className="zine-print absolute -right-8 bottom-6 w-[40%] rotate-6 p-1.5 pb-5 sm:-right-14 sm:p-2 sm:pb-7">
            <Tape className="-top-3 left-1/4 [--zine-tape-width:4rem] -rotate-6" />
            <ZinePhoto
              className="aspect-[4/5] [--zine-photo-brightness:1.2] [&_img]:object-[50%_43%]"
              eager={false}
              photo={photos.bagHook}
              tone="duo"
            />
          </div>
        </div>
      </div>

      <div className="zine-print relative mt-16 -rotate-[0.6deg] px-6 pt-8 pb-9 sm:px-10 lg:mt-20">
        <Tape className="zine-tape--pink -top-3 left-8 -rotate-3" />
        <Tape className="-top-3 right-10 rotate-6" />
        <h3 className="font-display text-3xl leading-none uppercase sm:text-4xl">
          <span className="zine-highlight">{m.design_zine_pillars_title()}</span>
        </h3>
        <ol className="zine-sum mt-8 grid gap-x-12 gap-y-14 sm:grid-cols-2 lg:grid-cols-4 lg:gap-y-0">
          {pillars.map((pillar) => (
            <li className="relative" key={pillar.title()}>
              <h4 className="font-display text-[2.6rem] leading-none uppercase lg:text-[2rem] xl:text-[2.6rem]">
                <Overprint text={pillar.title()} tone="blue" />
              </h4>
              <p className="mt-2 leading-relaxed">{pillar.body()}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * The club telly: a paper-cut portable set with Sofie's tjejträning clip on
 * its upright screen. The clip carries her own caption, so the set only says
 * what is on.
 */
function ZineTelly() {
  return (
    <div className="relative w-[72%] -rotate-2 pt-12 sm:w-[68%]">
      <svg
        aria-hidden="true"
        className="absolute top-0 left-1/2 h-14 w-32 -translate-x-1/2 text-(--zine-ink)"
        fill="none"
        viewBox="0 0 128 56"
      >
        <path
          d="M64 54 L 22 6 M 64 54 L 104 10"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={4}
        />
        <circle
          cx="21"
          cy="6"
          fill="var(--zine-pink)"
          r="5"
          stroke="currentColor"
          strokeWidth={3}
        />
        <circle
          cx="105"
          cy="9"
          fill="var(--zine-pink)"
          r="5"
          stroke="currentColor"
          strokeWidth={3}
        />
      </svg>
      <div className="zine-offset-blue relative rounded-[1.75rem] border-[3px] border-(--zine-ink) bg-(--zine-yellow) p-3 sm:p-3.5">
        <ReelVideo
          className="aspect-[3/4] w-full rounded-[1.1rem] border-[3px] border-(--zine-ink) bg-(--zine-ink)"
          reel={reels.tjejtraning}
        />
        <div className="mt-2.5 flex items-center justify-between gap-3 pl-1">
          <p className="zine-mono text-[0.7rem] leading-tight font-bold tracking-wider text-(--zine-ink) uppercase sm:text-xs">
            <span className="mr-1.5 inline-block size-2 rounded-full bg-(--zine-pink) align-middle" />
            {m.design_zine_tv_now()}
          </p>
          <span aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
            <span className="size-5 rounded-full border-[3px] border-(--zine-ink) bg-(--zine-card)" />
            <span className="size-5 rounded-full border-[3px] border-(--zine-ink) bg-(--zine-pink)" />
          </span>
        </div>
      </div>
      <span
        aria-hidden="true"
        className="absolute -bottom-2.5 left-[18%] h-3 w-6 -skew-x-12 rounded-b-sm bg-(--zine-ink)"
      />
      <span
        aria-hidden="true"
        className="absolute right-[18%] -bottom-2.5 h-3 w-6 skew-x-12 rounded-b-sm bg-(--zine-ink)"
      />
    </div>
  );
}

export function ZineBabies() {
  return (
    <section className="zine-zigzag my-8 bg-(--zine-pink) py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-20 px-4 sm:px-6 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div className="relative">
          <ZineSun className="absolute -top-12 right-0 size-20 text-(--zine-yellow) sm:size-24" />
          <h2 className="relative font-display text-[clamp(2.9rem,13vw,5.75rem)] leading-[0.86] text-(--zine-ink) uppercase">
            {m.babies_title()}
          </h2>
          <ZineUnderline className="mt-1 h-4 w-56 text-(--zine-blue)" />
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-(--zine-ink)">
            {m.babies_body()}
          </p>
        </div>
        <div className="relative mx-auto w-[88%] max-w-md pb-28 sm:pb-32">
          <div className="zine-print relative ml-auto w-[88%] rotate-2 p-2.5 pb-10 sm:p-3 sm:pb-12">
            <Tape className="-top-3 left-1/2 -translate-x-1/2 -rotate-2" />
            <ZinePhoto
              className="aspect-[4/5] [&_img]:object-[50%_45%]"
              eager={false}
              photo={photos.padsAndBaby}
              tone="print"
            />
          </div>
          <figure className="absolute bottom-0 -left-5 flex w-[calc(100%+1.25rem)] items-end gap-3 sm:-left-10 sm:w-[calc(100%+2.5rem)]">
            <div className="zine-print relative w-[42%] shrink-0 -rotate-[8deg] p-1.5 pb-6 sm:p-2 sm:pb-8">
              <Tape className="zine-tape--blue -top-3 left-2 [--zine-tape-width:4rem] -rotate-12" />
              <ZinePhoto
                className="aspect-[4/5] [&_img]:object-[50%_44%]"
                eager={false}
                photo={photos.babyOnHip}
                tone="print"
              />
            </div>
            <figcaption className="zine-marker flex items-start gap-1.5 pb-3 text-[1.35rem] leading-[1.05] text-(--zine-ink) sm:text-2xl">
              <ZineArrowRight className="mt-1 h-4 w-7 shrink-0 rotate-180 text-(--zine-blue)" />
              {m.design_zine_carry_note()}
            </figcaption>
          </figure>
          <ZineHeart className="absolute -top-4 -right-3 size-10 rotate-12 text-(--zine-blue)" />
        </div>
      </div>
    </section>
  );
}

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

type BringAndVenueProps = {
  readonly venue: CourseVenue;
};

export function ZineBringAndVenue(props: BringAndVenueProps) {
  return (
    <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-24 px-4 pt-16 pb-24 sm:px-6 md:grid-cols-2 md:items-start lg:pt-20">
      <section className="zine-ruled zine-offset-blue relative -rotate-1 py-8 pr-6 pl-14 sm:pl-16">
        <Tape className="zine-tape--pink -top-3 right-8 rotate-6" />
        <h2 className="font-display text-[2.6rem] leading-none text-(--zine-blue) uppercase sm:text-5xl">
          {m.bring_title()}
        </h2>
        <p className="mt-3 text-lg leading-8">{m.bring_intro()}</p>
        <ul className="mt-3 grid gap-1">
          {bringItems.map((item) => (
            <li className="relative flex min-h-12 items-center" key={item()}>
              <ZineCheck className="absolute -left-11 size-8 text-(--zine-blue) sm:-left-12" />
              <span className="zine-marker text-[1.45rem] leading-tight">{item()}</span>
            </li>
          ))}
        </ul>
        <figure className="mt-5 -mb-16 flex items-center gap-4">
          <div className="zine-print relative w-36 shrink-0 rotate-[5deg] p-1.5 pb-5 sm:w-40">
            <Tape className="-top-3 left-1/4 [--zine-tape-width:4rem] -rotate-6" />
            <ZinePhoto
              className="aspect-square [&_img]:object-[50%_38%]"
              eager={false}
              photo={photos.padsAndToys}
              tone="print"
            />
          </div>
          <figcaption className="zine-marker -rotate-2 text-[1.35rem] leading-[1.1] text-(--zine-blue)">
            {m.design_zine_still_life()}
          </figcaption>
        </figure>
      </section>

      <section className="zine-on-blue zine-offset-yellow relative rotate-1 bg-(--zine-blue) p-6 text-(--zine-paper) sm:p-9 md:mt-10">
        <Tape className="zine-tape--solid -top-3 left-6 -rotate-6" />
        <h2 className="font-display text-[2.6rem] leading-none uppercase sm:text-5xl">
          {m.venue_title()}
        </h2>
        <p className="mt-4 text-lg leading-relaxed">{m.venue_body()}</p>
        <address className="mt-7 -rotate-2 bg-(--zine-card) text-(--zine-ink) not-italic">
          <a
            className="group flex items-center gap-4 p-4"
            href={googleMapsUrl(props.venue)}
            rel="noopener"
            target="_blank"
          >
            <ZinePin className="h-11 w-8 shrink-0 text-(--zine-pink)" />
            <span className="leading-snug">
              <strong className="block font-display text-2xl leading-none uppercase">
                {props.venue.name}
              </strong>
              <span className="mt-1 block decoration-(--zine-pink) decoration-wavy underline-offset-4 group-hover:underline">
                {props.venue.address}
                <span className="before:mr-1 before:content-[',']">{props.venue.city}</span>
              </span>
              <span className="zine-marker mt-1 block text-lg text-(--zine-blue)">
                {m.calendar_map_link()}
              </span>
            </span>
          </a>
        </address>
      </section>
    </div>
  );
}

export function ZineCommunity() {
  return (
    <section className="zine-zigzag zine-on-blue my-8 bg-(--zine-blue) py-20 text-(--zine-paper) sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-16 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <h2 className="font-display text-[clamp(2.6rem,11.5vw,5rem)] leading-[0.88] uppercase">
            <Overprint text={m.community_title()} tone="paper" />
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed">{m.community_body()}</p>
          <a
            className="zine-marker mt-9 inline-flex min-h-13 -rotate-2 items-center gap-3 bg-(--zine-yellow) px-5 py-2 text-[1.7rem] text-(--zine-ink) shadow-[5px_5px_0_var(--zine-pink)] transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[1px_1px_0_var(--zine-pink)]"
            href={INSTAGRAM_URL}
          >
            <ZineHeart className="size-6 text-(--zine-pink)" />
            {m.design_zine_handle({ handle: INSTAGRAM_HANDLE })}
          </a>
        </div>
        <div className="relative mx-auto w-[86%] max-w-sm lg:w-full">
          <div className="zine-print relative rotate-3 p-2.5 pb-12 sm:p-3 sm:pb-14">
            <Tape className="-top-3 left-6 -rotate-[10deg]" />
            <Tape className="zine-tape--pink -top-2 right-5 rotate-[8deg]" />
            <ZinePhoto
              className="aspect-square"
              eager={false}
              photo={photos.groupCheer}
              tone="print"
            />
            <p className="zine-marker absolute bottom-3 left-5 -rotate-2 text-2xl leading-none text-(--zine-blue) sm:text-3xl">
              {m.design_zine_join_us()}
            </p>
          </div>
          <ZineHeart className="absolute -right-5 -bottom-5 size-12 rotate-12 text-(--zine-pink)" />
          <ZineStar className="absolute -top-6 -right-5 size-10 text-(--zine-yellow)" />
        </div>
      </div>
    </section>
  );
}

export function ZineAbout() {
  return (
    <section
      className="mx-auto grid max-w-6xl gap-14 px-4 py-16 sm:px-6 md:grid-cols-[0.8fr_1.2fr] md:items-center lg:py-20"
      id="about"
    >
      <div className="zine-offset relative mx-auto w-[72%] max-w-xs -rotate-3 bg-(--zine-card) p-3 pb-12 md:w-full">
        <Tape className="-top-3 -left-4 -rotate-[30deg]" />
        <Tape className="zine-tape--pink -right-4 -bottom-2 -rotate-[30deg]" />
        <ZinePhoto
          className="aspect-[4/5] [&_img]:object-[50%_37%]"
          eager={false}
          photo={photos.sofieSelfie}
          tone="print"
        />
        <ZineStar className="absolute right-4 bottom-3 size-7 text-(--zine-pink)" />
      </div>
      <SectionHeading page={ZINE_PAGES.about} title={m.about_title()}>
        <p className="mt-6 max-w-xl text-lg leading-relaxed">{m.about_body()}</p>
        <p className="zine-marker mt-6 w-fit -rotate-2 text-4xl text-(--zine-blue)">
          {m.design_zine_signature()}
        </p>
        <p className="zine-mono mt-5 text-xs">{m.about_placeholder_note()}</p>
      </SectionHeading>
    </section>
  );
}

export function ZinePersonalTraining() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="zine-marker mb-1 flex items-center gap-2 text-xl text-(--zine-blue)">
        <ZineScissors className="h-5 w-8 shrink-0" />
        {m.design_zine_cut_out()}
      </p>
      <div className="zine-coupon grid gap-6 bg-(--zine-card) p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-10 sm:p-9">
        <div>
          <h2 className="font-display text-[2.6rem] leading-none text-(--zine-blue) uppercase sm:text-5xl">
            <span className="zine-highlight">{m.pt_title()}</span>
          </h2>
          <p className="mt-3 max-w-lg text-lg leading-relaxed">{m.pt_body()}</p>
        </div>
        <a
          className="zine-offset inline-flex min-h-14 items-center justify-center gap-3 bg-(--zine-blue) px-7 font-display text-[1.7rem] text-(--zine-paper) uppercase transition-[box-shadow,translate] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--zine-pink)]"
          href={MAILTO}
        >
          {m.pt_cta()}
          <ZineArrowRight className="h-5 w-8" />
        </a>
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
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

/** Questions on slips of paper in the mums' handwriting; Sofie answers in type. */
export function ZineFaq() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:py-20" id="faq">
      <SectionHeading page={ZINE_PAGES.faq} title={m.faq_title()}>
        {null}
      </SectionHeading>
      <div className="mt-10 grid gap-3.5">
        {faqs.map((faq, index) => (
          <details
            className={`zine-faq zine-print ${index % 2 === 0 ? "-rotate-[0.5deg]" : "rotate-[0.4deg] sm:ml-8"} ${index % 3 === 0 ? "sm:mr-8" : ""}`}
            key={faq.question()}
          >
            <summary className="zine-marker flex min-h-16 items-center justify-between gap-4 px-4 py-3 text-[1.55rem] leading-[1.15] text-(--zine-blue) sm:px-6 sm:text-[1.8rem]">
              <span>{faq.question()}</span>
              <svg
                aria-hidden="true"
                className="zine-faq__plus size-7 shrink-0 text-(--zine-pink)"
                fill="none"
                viewBox="0 0 28 28"
              >
                <path
                  d="M14 3 C 13 10, 15 18, 14 25 M 3 14 C 10 13, 18 15, 25 14"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth={4}
                />
              </svg>
            </summary>
            <p className="max-w-2xl px-4 pb-5 text-lg leading-relaxed sm:px-6">{faq.answer()}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

const terms = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
] as const satisfies ReadonlyArray<() => string>;

export function ZineTerms() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="border-y-2 border-dashed border-(--zine-blue) py-10">
        <p className="zine-mono text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
          {m.design_zine_small_print()}
        </p>
        <h2 className="mt-2 font-display text-4xl uppercase sm:text-5xl">{m.terms_title()}</h2>
        <ol className="mt-7 grid list-decimal gap-x-14 gap-y-4 pl-6 text-base leading-relaxed marker:font-display marker:text-xl marker:text-(--zine-blue) md:grid-cols-2">
          {terms.map((term) => (
            <li className="pl-1.5" key={term()}>
              {term()}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ZineContact() {
  return (
    <section
      className="mx-auto grid max-w-6xl gap-x-14 gap-y-16 px-4 pt-14 pb-24 sm:px-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-center"
      id="contact"
    >
      <div>
        <SectionHeading page={ZINE_PAGES.contact} title={m.contact_title()}>
          <p className="mt-5 text-xl">{m.contact_body()}</p>
        </SectionHeading>
        <ul className="zine-scatter mt-10 flex flex-col items-start gap-8 sm:flex-row sm:flex-wrap">
          <li className="zine-wiggle max-w-full">
            <a
              className="zine-offset-blue flex min-h-12 flex-col bg-(--zine-pink) px-6 py-4 text-(--zine-ink)"
              href={MAILTO}
            >
              <span className="zine-marker text-lg leading-tight">{m.contact_email_label()}</span>
              <span className="font-display text-[1.75rem] leading-tight break-all sm:text-4xl">
                {CONTACT_EMAIL}
              </span>
            </a>
          </li>
          <li className="zine-wiggle max-w-full">
            <a
              className="zine-on-blue zine-offset-yellow flex min-h-12 flex-col bg-(--zine-blue) px-6 py-4 text-(--zine-paper)"
              href={INSTAGRAM_URL}
            >
              <span className="zine-marker text-lg leading-tight">
                {m.contact_instagram_label()}
              </span>
              <span className="font-display text-[1.75rem] leading-tight sm:text-4xl">
                {m.design_zine_handle({ handle: INSTAGRAM_HANDLE })}
              </span>
            </a>
          </li>
        </ul>
      </div>
      <div className="relative mx-auto w-[70%] max-w-[17rem] lg:w-full">
        <ZineSun className="absolute -top-12 -right-12 size-32 text-(--zine-yellow)" />
        <figure className="zine-print relative rotate-[4deg] p-2.5 pb-12">
          <Tape className="zine-tape--pink -top-3 left-1/2 -translate-x-1/2 -rotate-3" />
          <ZinePhoto
            className="aspect-[4/5] [&_img]:object-[50%_74%]"
            eager={false}
            photo={photos.crawlTogether}
            tone="print"
          />
          <figcaption className="zine-marker absolute bottom-2.5 left-4 -rotate-1 text-2xl leading-none text-(--zine-blue)">
            {m.design_zine_come_as_you_are()}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function ZineFooter() {
  return (
    <footer className="zine-zigzag-top zine-on-blue bg-(--zine-blue) pt-16 pb-10 text-(--zine-paper)">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 md:items-end">
        <div>
          <p className="font-display text-6xl leading-[0.85] uppercase sm:text-8xl">
            <Overprint text={m.app_name()} tone="paper" />
          </p>
          <p className="zine-mono mt-4 text-xs tracking-widest uppercase">
            {m.design_zine_issue()}
          </p>
        </div>
        <div className="space-y-2 text-base md:text-right">
          <p className="zine-marker text-2xl text-(--zine-yellow)">{m.footer_made_with()}</p>
          <p>{m.design_zine_colophon()}</p>
          <p>{m.placeholder_photos_note()}</p>
          <p>
            <Link
              className="inline-flex min-h-11 items-center underline decoration-(--zine-pink) decoration-2 underline-offset-4"
              to="/designs"
            >
              {m.design_zine_back()}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
