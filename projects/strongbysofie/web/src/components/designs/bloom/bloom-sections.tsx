import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import {
  BloomArchMark,
  BloomArrow,
  BloomExternal,
  BloomPlus,
} from "@/components/designs/bloom/bloom-ornaments";
import { BloomArch } from "@/components/designs/bloom/bloom-ui";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** The page's column: wide enough for display type, with phone-safe gutters. */
const COLUMN = "mx-auto max-w-[84rem] px-5 sm:px-8";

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

/** The strength spread: a plum field behind a doorway, gloves on, four numbered parts. */
export function BloomTraining() {
  return (
    <section className="scroll-mt-4 pt-6" id="training">
      <div className="bloom-dome bloom-field--plum">
        <div className={`bloom-dome__inner pb-20 lg:pb-28 ${COLUMN}`}>
          <div className="lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8">
            <div className="lg:col-span-6">
              <h2 className="bloom-display bloom-title text-center lg:text-left">
                {m.training_title()}
              </h2>
              <p className="mt-8 max-w-[35rem] text-lg leading-relaxed lg:text-xl">
                {m.training_body()}
              </p>
              <p className="bloom-italic mt-8 max-w-[35rem] text-[1.45rem] leading-[1.25] text-(--bloom-apricot) sm:text-[1.9rem]">
                {m.training_goal()}
              </p>
            </div>
            <div className="relative mx-auto mt-14 w-full max-w-[32rem] pb-10 pl-6 lg:col-span-5 lg:col-start-8 lg:mt-0 lg:pl-10">
              <div className="bloom-echo [--arch-aspect:0.86] [--echo:var(--bloom-terracotta)]">
                <BloomArch className="[--focus:27%_50%]" eager={false} photo={photos.padKick} />
              </div>
              <BloomArch
                className="bloom-arch--rim absolute bottom-0 left-0 w-[40%] [--arch-aspect:0.74] [--rim:var(--bloom-plum)] [--focus:72%_40%]"
                eager={false}
                photo={photos.glovesUp}
              />
            </div>
          </div>

          <h3 className="bloom-italic mt-20 text-[2rem] leading-tight text-(--bloom-apricot) sm:text-[2.5rem] lg:mt-28">
            {m.design_bloom_pillars_title()}
          </h3>
          <ol className="bloom-pillars mt-6 grid gap-x-8 lg:grid-cols-4">
            {pillars.map((pillar) => (
              <li className="bloom-pillar" key={pillar.title()}>
                <h4 className="bloom-display text-[2.1rem] sm:text-[2.4rem]">{pillar.title()}</h4>
                <p className="mt-2 text-lg leading-relaxed">{pillar.body()}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function BloomBabies() {
  return (
    <section className="bloom-field--apricot">
      <div
        className={`py-20 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8 lg:py-28 ${COLUMN}`}
      >
        <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <h2 className="bloom-display bloom-title text-(--bloom-plum)">{m.babies_title()}</h2>
          <p className="mt-7 max-w-[35rem] text-lg leading-relaxed lg:text-xl">{m.babies_body()}</p>
        </div>
        <div className="relative mt-12 max-w-[34rem] pr-6 pb-12 lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:mt-0 lg:max-w-none lg:pr-12 lg:pb-16">
          <div className="bloom-echo [--arch-aspect:1.12] [--echo:var(--bloom-terracotta)]">
            <BloomArch className="[--focus:58%_50%]" eager={false} photo={photos.liftPlay} />
          </div>
          <BloomArch
            className="bloom-arch--rim absolute right-0 bottom-0 w-[36%] [--arch-aspect:0.7] [--rim:var(--bloom-apricot)] [--focus:50%_62%]"
            eager={false}
            photo={photos.babyHold}
          />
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

/** Before you come: a tall list beside a tall arch, then where to find us. */
export function BloomBringAndVenue(props: BringAndVenueProps) {
  return (
    <div className={`py-20 lg:grid lg:grid-cols-12 lg:gap-x-8 lg:py-28 ${COLUMN}`}>
      <section className="lg:col-span-7 lg:col-start-6 lg:row-start-1">
        <h2 className="bloom-display bloom-title text-(--bloom-plum)">{m.bring_title()}</h2>
        <p className="mt-6 max-w-[35rem] text-lg leading-relaxed lg:text-xl">{m.bring_intro()}</p>
        <ul className="bloom-lines mt-8">
          {bringItems.map((item) => (
            <li
              className="bloom-display py-4 text-[1.7rem] leading-[1.1] text-(--bloom-plum) sm:py-5 sm:text-[2.25rem]"
              key={item()}
            >
              {item()}
            </li>
          ))}
        </ul>
      </section>

      <div className="bloom-echo mt-14 w-[78%] max-w-[24rem] [--arch-aspect:0.66] [--echo:var(--bloom-blush)] lg:sticky lg:top-10 lg:col-span-4 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-full lg:max-w-none lg:self-start">
        <BloomArch className="[--focus:62%_50%]" eager={false} photo={photos.glovesDetail} />
      </div>

      <section className="mt-20 lg:col-span-7 lg:col-start-6 lg:row-start-2 lg:mt-24">
        <h2 className="bloom-display bloom-title--sm text-(--bloom-plum)">{m.venue_title()}</h2>
        <p className="mt-5 max-w-[35rem] text-lg leading-relaxed lg:text-xl">{m.venue_body()}</p>
        <a
          aria-label={m.design_bloom_open_map_venue({
            address: props.venue.address,
            venue: props.venue.name,
          })}
          className="bloom-field--oat group mt-8 flex max-w-[35rem] items-center justify-between gap-4 rounded-[1.75rem] px-6 py-5 sm:px-8 sm:py-6"
          href={googleMapsUrl(props.venue)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <address className="text-lg leading-snug not-italic">
            <span className="font-extrabold">{props.venue.name}</span>
            <br />
            <span className="bloom-display text-[2rem] leading-[1.1] text-(--bloom-plum) sm:text-[2.4rem]">
              {props.venue.address}
            </span>
            <br />
            {props.venue.city}
            <span className="bloom-link mt-2 block">{m.design_bloom_open_map()}</span>
          </address>
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-(--bloom-plum) text-(--bloom-cream) transition-colors group-hover:bg-(--bloom-terracotta) motion-reduce:transition-none">
            <BloomExternal className="size-7" />
          </span>
        </a>
      </section>
    </div>
  );
}

export function BloomCommunity() {
  return (
    <section className="bloom-field--blush">
      <div
        className={`py-20 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8 lg:py-28 ${COLUMN}`}
      >
        <div className="lg:col-span-7">
          <h2 className="bloom-display bloom-title text-(--bloom-plum)">{m.community_title()}</h2>
          <p className="mt-7 max-w-[35rem] text-lg leading-relaxed lg:text-xl">
            {m.community_body()}
          </p>
          <a className="bloom-button bloom-button--plum mt-9" href={INSTAGRAM_URL}>
            <span className="sr-only">{m.contact_instagram_label()}</span>
            {m.design_bloom_handle({ handle: INSTAGRAM_HANDLE })}
            <BloomArrow className="size-5" />
          </a>
        </div>
        <div className="bloom-echo mt-14 ml-auto w-[78%] max-w-[24rem] [--arch-aspect:0.68] [--echo:var(--bloom-terracotta)] lg:col-span-4 lg:col-start-9 lg:mt-0 lg:w-full lg:max-w-none">
          <BloomArch className="[--focus:55%_50%]" eager={false} photo={photos.highFive} />
        </div>
      </div>
    </section>
  );
}

export function BloomAbout() {
  return (
    <section
      className={`scroll-mt-4 py-20 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-8 lg:py-28 ${COLUMN}`}
      id="about"
    >
      <div className="bloom-echo w-[78%] max-w-[24rem] [--arch-aspect:0.76] [--echo:var(--bloom-apricot)] lg:col-span-4 lg:w-full lg:max-w-none">
        <BloomArch className="[--focus:50%_30%]" eager={false} photo={photos.blueGloves} />
      </div>
      <div className="mt-14 lg:col-span-7 lg:col-start-6 lg:mt-0">
        <h2 className="bloom-display bloom-title text-(--bloom-plum)">
          <em>{m.about_title()}</em>
        </h2>
        <p className="mt-7 max-w-[36rem] text-lg leading-relaxed lg:text-xl">{m.about_body()}</p>
        <p className="bloom-italic mt-7 text-[2.25rem] leading-none text-(--bloom-terracotta)">
          {m.design_bloom_signature()}
        </p>
        <p className="mt-5 text-sm text-(--bloom-muted)">{m.about_placeholder_note()}</p>
      </div>
    </section>
  );
}

export function BloomPersonalTraining() {
  return (
    <section className={COLUMN}>
      <div className="bloom-field--terracotta rounded-[2rem] px-7 py-10 sm:px-12 sm:py-14 lg:flex lg:items-end lg:justify-between lg:gap-12">
        <div>
          <h2 className="bloom-display bloom-title--sm">{m.pt_title()}</h2>
          <p className="mt-4 max-w-[35rem] text-lg leading-relaxed lg:text-xl">{m.pt_body()}</p>
        </div>
        <a className="bloom-button bloom-button--cream mt-8 shrink-0 lg:mt-0" href={MAILTO}>
          {m.pt_cta()}
          <BloomArrow className="size-5" />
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
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

export function BloomFaq() {
  return (
    <section
      className={`scroll-mt-4 py-20 lg:grid lg:grid-cols-12 lg:gap-x-8 lg:py-28 ${COLUMN}`}
      id="faq"
    >
      <div className="lg:sticky lg:top-10 lg:col-span-5 lg:self-start">
        <h2 className="bloom-display bloom-title text-(--bloom-plum)">{m.faq_title()}</h2>
        <p className="mt-6 max-w-[26rem] text-lg leading-relaxed lg:text-xl">
          {m.design_bloom_faq_more()}
        </p>
        <a className="bloom-link mt-3 inline-flex min-h-11 items-center text-lg" href={MAILTO}>
          {CONTACT_EMAIL}
        </a>
      </div>
      <div className="mt-10 lg:col-span-7 lg:mt-3">
        {faqs.map((faq) => (
          <details className="bloom-faq" key={faq.question()}>
            <summary>
              <span>{faq.question()}</span>
              <span className="bloom-faq__icon">
                <BloomPlus className="size-5" />
              </span>
            </summary>
            <p className="max-w-[38rem] pr-4 pb-7 text-lg leading-relaxed">{faq.answer()}</p>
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

export function BloomTerms() {
  return (
    <section className="bloom-field--oat">
      <div className={`py-16 lg:py-20 ${COLUMN}`}>
        <h2 className="bloom-display bloom-title--sm text-(--bloom-plum)">{m.terms_title()}</h2>
        <ol className="bloom-terms mt-9 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {terms.map((term) => (
            <li className="leading-relaxed" key={term()}>
              <span>{term()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The last doorway: one more plum field, the question asked out loud. */
export function BloomContact() {
  return (
    <section className="bloom-field--oat scroll-mt-4" id="contact">
      <div className="bloom-dome bloom-field--plum">
        <div className={`bloom-dome__inner pb-20 text-center lg:pb-24 ${COLUMN}`}>
          <h2 className="bloom-display mx-auto max-w-[12ch] text-[clamp(3.25rem,14vw,8.5rem)] text-balance">
            <em>{m.contact_title()}</em>
          </h2>
          <p className="mx-auto mt-7 max-w-[30rem] text-lg leading-relaxed lg:text-xl">
            {m.contact_body()}
          </p>
          <ul className="mt-9 flex flex-col items-stretch justify-center gap-4 sm:flex-row sm:items-center">
            <li>
              <a className="bloom-button bloom-button--apricot w-full sm:w-auto" href={MAILTO}>
                <span className="sr-only">{m.contact_email_label()}</span>
                {CONTACT_EMAIL}
              </a>
            </li>
            <li>
              <a
                className="bloom-button bloom-button--outline w-full sm:w-auto"
                href={INSTAGRAM_URL}
              >
                <span className="sr-only">{m.contact_instagram_label()}</span>
                {m.design_bloom_handle({ handle: INSTAGRAM_HANDLE })}
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export function BloomFooter() {
  return (
    <footer className="bloom-field--plum">
      <div
        className={`grid gap-8 border-t-[1.5px] border-(--bloom-cream)/25 pt-10 pb-12 md:grid-cols-[1fr_auto] md:items-end ${COLUMN}`}
      >
        <div>
          <p className="flex items-center gap-3">
            <BloomArchMark className="h-9 w-6 shrink-0 text-(--bloom-apricot) sm:h-12 sm:w-8" />
            <span className="bloom-display text-[2.5rem] sm:text-6xl">{m.app_name()}</span>
          </p>
          <p className="bloom-italic mt-4 text-2xl text-(--bloom-apricot)">
            {m.design_bloom_footer_tagline()}
          </p>
        </div>
        <div className="space-y-1.5 md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.placeholder_photos_note()}</p>
          <p>
            <Link className="bloom-link inline-flex min-h-11 items-center" to="/designs">
              {m.design_bloom_back()}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
