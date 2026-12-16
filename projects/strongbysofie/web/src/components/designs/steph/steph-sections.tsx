import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { MapsLink, StephPhoto } from "@/components/designs/steph/steph-ui";
import { photos } from "@/lib/photos";
import type { Photo } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** The page's one measure: every section is this wide, with the same air above and below. */
const SECTION = "mx-auto max-w-[68rem] px-5 py-20 sm:px-8 sm:py-28";

type PairProps = {
  /** The heading and the paragraphs. */
  readonly children: ReactNode;
  readonly id: string | undefined;
  /** Where the crop centres, as a Tailwind `object-*` class. */
  readonly imageClassName: string;
  readonly photo: Photo;
  /** Which side the photo takes on a wide screen. On a phone it always comes first. */
  readonly photoSide: "left" | "right";
};

/**
 * The page's one layout: a photo and a few lines beside it. Every section
 * that has a picture uses it, so the eye learns the pattern once.
 */
function Pair(props: PairProps) {
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-24" id={props.id}>
      <StephPhoto
        className={`aspect-[4/5] w-full max-w-[30rem] ${props.photoSide === "right" ? "lg:order-last lg:justify-self-end" : ""}`}
        eager={false}
        imageClassName={props.imageClassName}
        photo={props.photo}
      />
      <div className="max-w-[32rem]">{props.children}</div>
    </div>
  );
}

/** Sofie's line, alone on the page. */
export function StephWords() {
  return (
    <section className={`${SECTION} text-center`}>
      <h2 className="steph-serif mx-auto max-w-[14ch] text-[clamp(2.4rem,10vw,4rem)] italic">
        {m.tagline_show_them()}
      </h2>
      <p className="steph-muted mx-auto mt-6 max-w-[26rem] sm:text-xl">{m.tagline_body()}</p>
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

export function StephTraining() {
  return (
    <section className={SECTION} id="training">
      <Pair
        id={undefined}
        imageClassName="object-[50%_30%]"
        photo={photos.smilePads}
        photoSide="right"
      >
        <h2 className="steph-serif steph-h2">{m.training_title()}</h2>
        <p className="mt-6">{m.training_body()}</p>
        <p className="steph-muted mt-4">{m.training_goal()}</p>
      </Pair>
      <dl className="mt-16 grid gap-x-10 gap-y-8 border-t border-(--steph-line) pt-10 sm:mt-24 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((pillar) => (
          <div key={pillar.title()}>
            <dt className="steph-serif text-2xl">{pillar.title()}</dt>
            <dd className="steph-muted mt-1.5 text-base">{pillar.body()}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const bring = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<() => string>;

type VenueProps = {
  readonly venue: CourseVenue;
};

/** Coming with a baby: that it's welcome, what to pack and what the place is like. */
export function StephBabies(props: VenueProps) {
  return (
    <section className={SECTION}>
      <Pair
        id={undefined}
        imageClassName="object-bottom"
        photo={photos.padsOverBaby}
        photoSide="left"
      >
        <h2 className="steph-serif steph-h2">{m.babies_title()}</h2>
        <p className="mt-6">{m.babies_body()}</p>
      </Pair>
      <div className="mt-16 grid gap-x-24 gap-y-12 border-t border-(--steph-line) pt-10 sm:mt-24 lg:grid-cols-2">
        <div className="max-w-[30rem]">
          <h3 className="steph-serif text-2xl">{m.bring_title()}</h3>
          <p className="steph-muted mt-2 text-base">{m.bring_intro()}</p>
          <ul className="mt-4 text-base">
            {bring.map((item) => (
              <li className="border-t border-(--steph-line) py-2.5" key={item()}>
                {item()}
              </li>
            ))}
          </ul>
        </div>
        <div className="max-w-[30rem]">
          <h3 className="steph-serif text-2xl">{m.venue_title()}</h3>
          <p className="steph-muted mt-2 text-base">{m.venue_body()}</p>
          <MapsLink className="mt-4 inline-block text-base" venue={props.venue} />
        </div>
      </div>
    </section>
  );
}

/** Sofie herself, then the two smaller things she offers around the classes. */
export function StephAbout() {
  return (
    <section className={SECTION} id="about">
      <Pair
        id={undefined}
        imageClassName="object-[22%_38%]"
        photo={photos.sofieSelfie}
        photoSide="right"
      >
        <h2 className="steph-serif steph-h2">{m.about_title()}</h2>
        <p className="mt-6">{m.about_body()}</p>
        <p className="steph-muted mt-4 text-base">{m.about_placeholder_note()}</p>
      </Pair>
      <div className="mt-16 grid gap-x-24 gap-y-12 border-t border-(--steph-line) pt-10 sm:mt-24 lg:grid-cols-2">
        <div className="max-w-[30rem]">
          <h3 className="steph-serif text-2xl">{m.pt_title()}</h3>
          <p className="steph-muted mt-2 text-base">{m.pt_body()}</p>
          <a className="steph-link mt-2 inline-flex min-h-11 items-center text-base" href={MAILTO}>
            {m.pt_cta()}
          </a>
        </div>
        <div className="max-w-[30rem]">
          <h3 className="steph-serif text-2xl">{m.community_title()}</h3>
          <p className="steph-muted mt-2 text-base">{m.community_body()}</p>
          <a
            className="steph-link mt-2 inline-flex min-h-11 items-center text-base"
            href={INSTAGRAM_URL}
          >
            {m.design_steph_instagram({ handle: INSTAGRAM_HANDLE })}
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
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

const terms = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
] as const satisfies ReadonlyArray<() => string>;

type FoldProps = {
  readonly children: ReactNode;
  readonly title: string;
};

/** A question that opens to its answer. Closed, the page stays a short list of questions. */
function Fold(props: FoldProps) {
  return (
    <details className="steph-fold">
      <summary>
        <span>{props.title}</span>
        <span aria-hidden="true" className="steph-fold__sign" />
      </summary>
      <div className="steph-muted pr-8 pb-6 text-[1.0625rem]">{props.children}</div>
    </details>
  );
}

/** The questions, and the booking terms as the last one: there to read, never in the way. */
export function StephFaq() {
  return (
    <section className={SECTION} id="faq">
      <div className="mx-auto max-w-[42rem]">
        <h2 className="steph-serif steph-h2">{m.faq_title()}</h2>
        <div className="mt-8 border-t border-(--steph-line) sm:mt-12">
          {faqs.map((faq) => (
            <Fold key={faq.question()} title={faq.question()}>
              <p>{faq.answer()}</p>
            </Fold>
          ))}
          <Fold title={m.terms_title()}>
            <ol className="grid list-decimal gap-3 pl-5">
              {terms.map((term) => (
                <li key={term()}>{term()}</li>
              ))}
            </ol>
          </Fold>
        </div>
      </div>
    </section>
  );
}

const CONTACT_LINK =
  "steph-serif steph-link steph-link--light inline-flex min-h-12 items-center text-[clamp(1.5rem,6.5vw,2.25rem)] break-all";

export function StephContact(props: VenueProps) {
  return (
    <section className="bg-(--steph-tint)" id="contact">
      <div className={`${SECTION} text-center`}>
        <h2 className="steph-serif steph-h2">{m.contact_title()}</h2>
        <p className="steph-muted mt-4">{m.contact_body()}</p>
        <ul className="mt-10 grid gap-2">
          <li>
            <a className={CONTACT_LINK} href={MAILTO}>
              {CONTACT_EMAIL}
            </a>
          </li>
          <li>
            <a className={CONTACT_LINK} href={INSTAGRAM_URL}>
              {m.design_steph_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </li>
        </ul>
        <MapsLink className="mt-10 inline-block text-base" venue={props.venue} />
      </div>
    </section>
  );
}

export function StephFooter() {
  return (
    <footer className="mx-auto max-w-[68rem] px-5 py-12 text-center sm:px-8">
      <p className="steph-serif text-2xl">{m.app_name()}</p>
      <div className="steph-muted mt-4 space-y-1 text-[0.9375rem]">
        <p>{m.footer_made_with()}</p>
        <p>{m.photos_note()}</p>
        <p>
          <Link
            className="inline-flex min-h-11 items-center underline underline-offset-4"
            to="/designs"
          >
            {m.design_steph_back()}
          </Link>
        </p>
      </div>
    </footer>
  );
}
