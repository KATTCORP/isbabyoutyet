import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { MapsLink, NestIcon, NestPhoto, RingText } from "@/components/designs/nest/nest-ui";
import { photos } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

const SECTION = "mx-auto max-w-[82rem] px-4 sm:px-6 lg:px-8";

type Pillar = {
  /** Where this pillar's quarter starts on the ring, in hundredths clockwise from the top. */
  readonly arcStart: number;
  readonly body: () => string;
  readonly title: () => string;
  readonly tone: string;
};

/** In reading order; each takes the quarter of the ring nearest to where it sits on a wide screen. */
const pillars = [
  {
    arcStart: 75,
    body: m.pillar_technique_body,
    title: m.pillar_technique,
    tone: "var(--nest-peach)",
  },
  {
    arcStart: 0,
    body: m.pillar_strength_body,
    title: m.pillar_strength,
    tone: "var(--nest-cream)",
  },
  {
    arcStart: 50,
    body: m.pillar_cardio_body,
    title: m.pillar_cardio,
    tone: "var(--nest-sage-deep)",
  },
  {
    arcStart: 25,
    body: m.pillar_mobility_body,
    title: m.pillar_mobility,
    tone: "var(--nest-eucalyptus)",
  },
] as const satisfies ReadonlyArray<Pillar>;

type QuarterProps = {
  readonly pillar: Pillar;
  /** Stroke width on the 100-unit ring. */
  readonly weight: number;
};

/** One pillar's quarter of the ring. */
function Quarter(props: QuarterProps) {
  return (
    <circle
      cx="50"
      cy="50"
      fill="none"
      pathLength="100"
      r={50 - props.weight / 2}
      stroke={props.pillar.tone}
      strokeDasharray="23 77"
      strokeDashoffset={-(props.pillar.arcStart + 1)}
      strokeWidth={props.weight}
    />
  );
}

/** A pillar's own mark: the ring, with only its quarter lit. */
function QuarterMark(props: { readonly pillar: Pillar }) {
  return (
    <svg aria-hidden="true" className="size-14 shrink-0 -rotate-90" viewBox="0 0 100 100">
      <circle cx="50" cy="50" fill="none" r="41" stroke="var(--nest-forest)" strokeWidth="18" />
      <Quarter pillar={props.pillar} weight={18} />
    </svg>
  );
}

export function NestTraining() {
  return (
    <section
      className="nest-dark relative overflow-clip bg-(--nest-forest-deep) text-(--nest-cream)"
      id="training"
    >
      <div className={`${SECTION} py-20 sm:py-28`}>
        <div className="grid gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-20">
          <div>
            <h2 className="nest-display nest-h2">{m.training_title()}</h2>
            <p className="mt-7 max-w-[36rem] text-(--nest-sage-soft) lg:text-xl">
              {m.training_body()}
            </p>
            <p className="mt-7 max-w-[36rem] text-2xl leading-snug font-bold text-(--nest-peach) sm:text-[1.7rem]">
              {m.training_goal()}
            </p>
          </div>
          <div className="relative ml-auto w-[88%] max-w-[34rem] max-lg:-mr-[14vw] lg:-mr-[8vw] lg:w-[112%] lg:max-w-none">
            <span
              aria-hidden="true"
              className="absolute -top-[10%] -left-[16%] aspect-square w-[70%] rounded-full bg-(--nest-peach)"
            />
            <NestPhoto
              className="relative aspect-square w-full"
              eager={false}
              imageClassName="object-[22%_50%]"
              photo={photos.padKick}
            />
          </div>
        </div>

        <h3 className="nest-display mt-24 max-w-[14ch] text-[clamp(2.4rem,8.5vw,4.5rem)] lg:mx-auto lg:mt-32 lg:max-w-none lg:text-center">
          {m.design_nest_pillars_title()}
        </h3>
        <div className="nest-pillars mt-12 lg:mt-16">
          <div className="nest-pillars__circle">
            <svg
              aria-hidden="true"
              className="absolute inset-0 size-full -rotate-90"
              viewBox="0 0 100 100"
            >
              {pillars.map((pillar) => (
                <Quarter key={pillar.arcStart} pillar={pillar} weight={5} />
              ))}
            </svg>
            <NestPhoto
              className="absolute inset-[9%]"
              eager={false}
              imageClassName="object-[68%_40%]"
              photo={photos.glovesUp}
            />
          </div>
          <ul className="contents">
            {pillars.map((pillar) => (
              <li className="nest-pillar" key={pillar.arcStart}>
                <QuarterMark pillar={pillar} />
                <div>
                  <h4 className="text-[1.75rem] leading-tight font-extrabold tracking-tight lg:text-[2.25rem]">
                    {pillar.title()}
                  </h4>
                  <p className="mt-1.5 max-w-[19rem] text-(--nest-sage-soft) lg:text-xl">
                    {pillar.body()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function NestCommunity() {
  return (
    <section className="relative isolate overflow-clip">
      <div
        className={`${SECTION} grid gap-16 py-24 sm:py-32 lg:grid-cols-2 lg:items-center lg:gap-20`}
      >
        <div className="relative w-[80%] max-w-[30rem] max-lg:ml-[4%] lg:w-full lg:justify-self-center">
          <span
            aria-hidden="true"
            className="absolute -top-[16%] -left-[46%] -z-10 aspect-square w-[130%] rounded-full bg-(--nest-sage)"
          />
          <RingText
            className="absolute -top-[10%] -left-[10%] size-[120%] text-(--nest-forest-deep)"
            text={m.design_nest_community_ring()}
          />
          <NestPhoto
            className="aspect-square w-full"
            eager={false}
            imageClassName="object-[50%_36%]"
            photo={photos.highFive}
          />
        </div>
        <div>
          <h2 className="nest-display nest-h2 nest-h2--calm">{m.community_title()}</h2>
          <p className="mt-6 max-w-[34rem]">{m.community_body()}</p>
          <a className="nest-button nest-button--forest mt-8" href={INSTAGRAM_URL}>
            <NestIcon className="size-5 shrink-0" name="instagram" />
            {m.design_nest_community_cta({ handle: INSTAGRAM_HANDLE })}
          </a>
        </div>
      </div>
    </section>
  );
}

/** Sofie herself, and training with her one to one. */
export function NestAbout() {
  return (
    <section className="bg-(--nest-sage-soft)" id="about">
      <div className={`${SECTION} py-20 sm:py-28`}>
        <div className="grid gap-14 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-20">
          <div className="relative mx-auto w-[84%] max-w-[26rem] lg:w-full">
            <NestPhoto
              className="aspect-square w-full"
              eager={false}
              imageClassName="object-[42%_30%]"
              photo={photos.blueGloves}
            />
            <p className="nest-sticker absolute -right-[10%] -bottom-[6%] w-[40%] bg-(--nest-peach) text-[clamp(1rem,4.4vw,1.5rem)] text-(--nest-ink)">
              {m.design_nest_signature()}
            </p>
          </div>
          <div>
            <h2 className="nest-display nest-h2 nest-h2--calm">{m.about_title()}</h2>
            <p className="mt-6 max-w-[38rem] text-xl">{m.about_body()}</p>
            <p className="mt-4 text-base text-(--nest-muted)">{m.about_placeholder_note()}</p>
          </div>
        </div>

        <div className="mt-20 grid gap-6 border-t-[3px] border-(--nest-forest-deep) pt-8 lg:mt-28 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20 lg:pt-10">
          <h2 className="nest-display nest-h2 nest-h2--calm">{m.pt_title()}</h2>
          <div>
            <p className="max-w-[30rem] text-xl">{m.pt_body()}</p>
            <a className="nest-button nest-button--forest mt-6" href={MAILTO}>
              <NestIcon className="size-5 shrink-0" name="mail" />
              {m.pt_cta()}
            </a>
          </div>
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
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

export function NestFaq() {
  return (
    <section
      className={`${SECTION} grid gap-10 py-20 sm:py-28 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20`}
      id="faq"
    >
      <h2 className="nest-display nest-h2 nest-h2--calm lg:sticky lg:top-28 lg:self-start">
        {m.faq_title()}
      </h2>
      <div className="border-t-[3px] border-(--nest-forest-deep)">
        {faqs.map((faq) => (
          <details className="nest-faq border-b-2 border-(--nest-oat)" key={faq.question()}>
            <summary className="flex min-h-18 items-center justify-between gap-4 py-4 text-[1.3rem] leading-snug font-bold tracking-tight sm:text-2xl">
              <span>{faq.question()}</span>
              <span className="nest-faq__toggle flex size-11 shrink-0 items-center justify-center rounded-full bg-(--nest-forest-deep) text-(--nest-cream)">
                <NestIcon className="size-5" name="plus" />
              </span>
            </summary>
            <p className="max-w-[38rem] pr-4 pb-7">{faq.answer()}</p>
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

export function NestTerms() {
  return (
    <section className="bg-(--nest-sand)">
      <div className={`${SECTION} py-16 sm:py-20`}>
        <h2 className="nest-display text-[clamp(2rem,6vw,3rem)]">{m.terms_title()}</h2>
        <ol className="mt-8 grid gap-x-16 gap-y-6 text-base md:grid-cols-2" role="list">
          {terms.map((term, index) => (
            <li className="flex gap-4" key={term()}>
              <span
                aria-hidden="true"
                className="w-7 shrink-0 text-3xl leading-none font-extrabold tracking-tight text-(--nest-forest)"
              >
                {index + 1}
              </span>
              <span>{term()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type ContactProps = {
  readonly venue: CourseVenue;
};

const CONTACT_LINK =
  "nest-link text-[clamp(1.45rem,6.4vw,2.5rem)] leading-tight font-extrabold tracking-tight decoration-[3px]";

export function NestContact(props: ContactProps) {
  return (
    <section
      className="relative overflow-clip bg-(--nest-peach) [--nest-underline:var(--nest-forest-deep)]"
      id="contact"
    >
      <span
        aria-hidden="true"
        className="absolute -top-[24vw] -right-[22vw] aspect-square w-[64vw] rounded-full bg-(--nest-peach-deep) lg:-top-[20vw] lg:-right-[8vw] lg:w-[44vw]"
      />
      <div className={`${SECTION} relative py-20 sm:py-28`}>
        <h2 className="nest-display nest-h2 max-w-[11ch]">{m.contact_title()}</h2>
        <p className="mt-6 text-xl font-medium sm:text-2xl">{m.contact_body()}</p>
        <ul className="mt-12 grid gap-10 lg:grid-cols-[auto_auto_1fr] lg:gap-16">
          <li>
            <p className="font-bold">{m.contact_email_label()}</p>
            <a className={`${CONTACT_LINK} inline-flex min-h-12 items-center`} href={MAILTO}>
              {CONTACT_EMAIL}
            </a>
          </li>
          <li>
            <p className="font-bold">{m.contact_instagram_label()}</p>
            <a className={`${CONTACT_LINK} inline-flex min-h-12 items-center`} href={INSTAGRAM_URL}>
              {m.design_nest_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </li>
          <li>
            <p className="font-bold">{m.design_nest_venue_label()}</p>
            <MapsLink className="mt-2 text-xl" venue={props.venue} />
          </li>
        </ul>
      </div>
    </section>
  );
}

export function NestFooter() {
  return (
    <footer className="nest-dark bg-(--nest-forest-deep) text-(--nest-cream)">
      <div className={`${SECTION} grid gap-10 py-16 md:grid-cols-[1fr_auto] md:items-end`}>
        <div>
          <p className="nest-display text-[clamp(2.75rem,11vw,6rem)]">{m.app_name()}</p>
          <p className="mt-4 text-xl text-(--nest-peach)">{m.design_nest_colophon()}</p>
        </div>
        <div className="space-y-1.5 text-base text-(--nest-sage) md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.placeholder_photos_note()}</p>
          <p>
            <Link
              className="inline-flex min-h-11 items-center underline decoration-(--nest-peach) underline-offset-4"
              to="/designs"
            >
              {m.design_nest_back()}
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
