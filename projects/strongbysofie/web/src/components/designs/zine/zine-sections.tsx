import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import {
  ZineCheck,
  ZineHeart,
  ZinePin,
  ZineScissors,
  ZineStar,
  ZineUnderline,
} from "@/components/designs/zine/zine-doodles";
import { ZINE_PAGES } from "@/components/designs/zine/zine-pages";
import { Overprint, SectionHeading, Tape, ZinePhoto } from "@/components/designs/zine/zine-ui";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/placeholder-photos";
import type { Photo } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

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
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" id="training">
      <div className="grid gap-16 lg:grid-cols-[1fr_0.9fr] lg:items-start lg:gap-12">
        <SectionHeading page={ZINE_PAGES.training} title={m.training_title()}>
          <p className="mt-6 text-lg leading-relaxed">{m.training_body()}</p>
          <p className="mt-5 text-lg leading-relaxed font-semibold">
            <span className="zine-highlight">{m.training_goal()}</span>
          </p>
        </SectionHeading>
        <div className="relative mx-auto w-full max-w-md -rotate-2 pb-12 lg:mt-20">
          <Tape className="zine-tape--blue -top-3 left-1/3 rotate-3" />
          <ZinePhoto
            className="zine-torn aspect-[16/10]"
            eager={false}
            photo={photos.padKick}
            tone="blue"
          />
          <div className="absolute -right-2 bottom-0 w-1/2 rotate-6 bg-(--zine-card) p-1.5 sm:-right-6">
            <ZinePhoto
              className="aspect-[3/2]"
              eager={false}
              photo={photos.glovesPortrait}
              tone="duo"
            />
          </div>
        </div>
      </div>

      <h3 className="mt-16 font-display text-3xl text-(--zine-blue) uppercase sm:text-4xl">
        {m.design_zine_pillars_title()}
      </h3>
      <ul className="zine-scatter mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((pillar, index) => (
          <li
            className={`zine-wiggle relative border-2 border-(--zine-ink) p-5 ${index % 2 === 0 ? "bg-(--zine-pink)" : "bg-(--zine-card)"}`}
            key={pillar.title()}
          >
            <p aria-hidden="true" className="font-display text-6xl leading-none">
              <Overprint text={String(index + 1).padStart(2, "0")} tone="blue" />
            </p>
            <h4 className="mt-2 font-display text-3xl uppercase">{pillar.title()}</h4>
            <p className="mt-1.5 leading-relaxed">{pillar.body()}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ZineBabies() {
  return (
    <section className="zine-zigzag my-10 bg-(--zine-pink) py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 md:grid-cols-[0.85fr_1.15fr] md:items-center">
        <div className="relative mx-auto w-full max-w-[17rem] sm:max-w-xs">
          <div className="relative -rotate-3 bg-(--zine-card) p-3 pb-10">
            <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-2" />
            <ZinePhoto className="aspect-[3/4]" eager={false} photo={photos.babyHold} tone="blue" />
          </div>
          <div className="absolute -right-8 -bottom-10 w-36 rotate-[8deg] bg-(--zine-card) p-2 pb-6 sm:-right-14 sm:w-40">
            <Tape className="zine-tape--blue -top-3 left-2 w-16 -rotate-12" />
            <ZinePhoto
              className="aspect-square"
              eager={false}
              photo={photos.babyFeet}
              tone="blue"
            />
          </div>
        </div>
        <div className="relative">
          <ZineHeart className="absolute -top-10 right-2 size-10 rotate-12 text-(--zine-blue)" />
          <h2 className="font-display text-[clamp(2.6rem,11vw,5.5rem)] leading-[0.86] text-(--zine-ink) uppercase">
            {m.babies_title()}
          </h2>
          <ZineUnderline className="mt-1 h-4 w-56 text-(--zine-blue)" />
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-(--zine-ink)">
            {m.babies_body()}
          </p>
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
  readonly venue: CourseVenue | null;
};

export function ZineBringAndVenue(props: BringAndVenueProps) {
  return (
    <div className="mx-auto grid max-w-6xl gap-14 px-4 py-16 sm:px-6 md:grid-cols-2 md:gap-10">
      <section className="zine-ruled zine-offset-blue relative -rotate-1 py-8 pr-6 pl-14">
        <Tape className="zine-tape--pink -top-3 right-8 rotate-6" />
        <h2 className="font-display text-4xl leading-none text-(--zine-blue) uppercase sm:text-5xl">
          {m.bring_title()}
        </h2>
        <p className="mt-3 leading-8">{m.bring_intro()}</p>
        <ul className="mt-2">
          {bringItems.map((item) => (
            <li className="flex min-h-12 items-center gap-3" key={item()}>
              <ZineCheck className="size-8 shrink-0 text-(--zine-blue)" />
              <span className="zine-marker text-lg leading-snug">{item()}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="zine-on-blue relative rotate-1 self-start bg-(--zine-blue) p-6 text-(--zine-paper) sm:p-8">
        <Tape className="-top-3 left-6 -rotate-6" />
        <h2 className="font-display text-4xl leading-none uppercase sm:text-5xl">
          {m.venue_title()}
        </h2>
        <p className="mt-4 text-lg leading-relaxed">{m.venue_body()}</p>
        {props.venue ? (
          <address className="zine-mono mt-7 flex -rotate-2 items-center gap-4 bg-(--zine-paper) p-4 text-sm text-(--zine-ink) not-italic">
            <ZinePin className="h-11 w-8 shrink-0 text-(--zine-pink)" />
            <a
              className="underline-offset-4 hover:underline"
              href={googleMapsUrl(props.venue)}
              rel="noopener"
              target="_blank"
            >
              <strong className="font-bold">{props.venue.name}</strong>
              <br />
              {props.venue.address}
              <br />
              {props.venue.city}
            </a>
          </address>
        ) : null}
      </section>
    </div>
  );
}

const communityPhotos = [
  photos.sparring,
  photos.glovesUp,
  photos.blueGloves,
] as const satisfies ReadonlyArray<Photo>;

export function ZineCommunity() {
  return (
    <section className="zine-zigzag zine-on-blue my-10 bg-(--zine-blue) py-20 text-(--zine-paper) sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-14 px-4 sm:px-6 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="font-display text-[clamp(2.4rem,10vw,4.75rem)] leading-[0.88] uppercase">
            <Overprint text={m.community_title()} tone="paper" />
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed">{m.community_body()}</p>
          <a
            className="zine-marker mt-9 inline-flex min-h-12 -rotate-2 items-center gap-3 bg-(--zine-pink) px-5 py-2 text-2xl text-(--zine-ink) shadow-[5px_5px_0_var(--zine-paper)] transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[1px_1px_0_var(--zine-paper)]"
            href={INSTAGRAM_URL}
          >
            <ZineHeart className="size-6 text-(--zine-blue)" />
            {m.design_zine_handle({ handle: INSTAGRAM_HANDLE })}
          </a>
        </div>
        <ul className="zine-scatter grid grid-cols-3 gap-3 sm:gap-4">
          {communityPhotos.map((photo) => (
            <li className="bg-(--zine-card) p-1.5 pb-6 sm:p-2 sm:pb-8" key={photo.src}>
              <ZinePhoto className="aspect-square" eager={false} photo={photo} tone="pink" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function ZineAbout() {
  return (
    <section
      className="mx-auto grid max-w-6xl gap-14 px-4 py-16 sm:px-6 md:grid-cols-[0.8fr_1.2fr] md:items-center"
      id="about"
    >
      <div className="relative mx-auto w-full max-w-[17rem] -rotate-3 bg-(--zine-card) p-3 pb-12 zine-offset sm:max-w-xs">
        <Tape className="zine-tape--pink -top-3 -left-4 -rotate-[30deg]" />
        <Tape className="-right-4 -bottom-2 -rotate-[30deg]" />
        <ZinePhoto className="aspect-[4/5]" eager={false} photo={photos.bagWall} tone="duo" />
        <ZineStar className="absolute right-4 bottom-3 size-7 text-(--zine-pink)" />
      </div>
      <SectionHeading page={ZINE_PAGES.about} title={m.about_title()}>
        <p className="mt-6 text-lg leading-relaxed">{m.about_body()}</p>
        <p className="zine-marker mt-6 -rotate-2 text-3xl text-(--zine-blue)">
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
      <p className="zine-mono mb-2 flex items-center gap-2 text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
        <ZineScissors className="h-5 w-8 shrink-0" />
        {m.design_zine_cut_out()}
      </p>
      <div className="zine-coupon grid gap-6 bg-(--zine-card) p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div>
          <h2 className="font-display text-4xl leading-none text-(--zine-blue) uppercase sm:text-5xl">
            {m.pt_title()}
          </h2>
          <p className="mt-3 text-lg leading-relaxed">{m.pt_body()}</p>
        </div>
        <a
          className="zine-offset inline-flex min-h-12 items-center justify-center bg-(--zine-blue) px-7 font-display text-2xl text-(--zine-paper) uppercase transition-[box-shadow,translate] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--zine-pink)]"
          href={MAILTO}
        >
          {m.pt_cta()}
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
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

export function ZineFaq() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6" id="faq">
      <SectionHeading page={ZINE_PAGES.faq} title={m.faq_title()}>
        {null}
      </SectionHeading>
      <div className="mt-10 grid gap-4">
        {faqs.map((faq, index) => (
          <details
            className={`zine-faq border-2 border-(--zine-ink) bg-(--zine-card) open:bg-(--zine-pink-soft) ${index % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.5deg]"}`}
            key={faq.question()}
          >
            <summary className="flex min-h-14 items-center justify-between gap-4 px-4 py-3 font-display text-2xl leading-tight uppercase hover:text-(--zine-blue) sm:px-5 sm:text-3xl">
              <span>{faq.question()}</span>
              <svg
                aria-hidden="true"
                className="zine-faq__plus size-7 shrink-0 text-(--zine-blue)"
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
            <p className="px-4 pb-5 text-lg leading-relaxed sm:px-5">{faq.answer()}</p>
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
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="border-y-2 border-dashed border-(--zine-blue) py-10">
        <p className="zine-mono text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
          {m.design_zine_small_print()}
        </p>
        <h2 className="mt-2 font-display text-4xl uppercase sm:text-5xl">{m.terms_title()}</h2>
        <ol className="zine-mono mt-7 grid list-decimal gap-x-12 gap-y-4 pl-6 text-sm leading-relaxed marker:font-bold marker:text-(--zine-blue) md:grid-cols-2">
          {terms.map((term) => (
            <li className="pl-1" key={term()}>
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
    <section className="mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6" id="contact">
      <SectionHeading page={ZINE_PAGES.contact} title={m.contact_title()}>
        <p className="mt-5 text-xl">{m.contact_body()}</p>
      </SectionHeading>
      <ul className="zine-scatter mt-12 flex flex-col gap-8 sm:flex-row sm:flex-wrap">
        <li className="zine-wiggle">
          <a
            className="zine-offset-blue flex min-h-12 flex-col bg-(--zine-pink) px-6 py-4 text-(--zine-ink)"
            href={MAILTO}
          >
            <span className="zine-mono text-xs font-bold tracking-widest uppercase">
              {m.contact_email_label()}
            </span>
            <span className="font-display text-[1.75rem] leading-tight break-all sm:text-4xl">
              {CONTACT_EMAIL}
            </span>
          </a>
        </li>
        <li className="zine-wiggle">
          <a
            className="zine-offset flex min-h-12 flex-col bg-(--zine-blue) px-6 py-4 text-(--zine-paper)"
            href={INSTAGRAM_URL}
          >
            <span className="zine-mono text-xs font-bold tracking-widest uppercase">
              {m.contact_instagram_label()}
            </span>
            <span className="font-display text-[1.75rem] leading-tight sm:text-4xl">
              {m.design_zine_handle({ handle: INSTAGRAM_HANDLE })}
            </span>
          </a>
        </li>
      </ul>
    </section>
  );
}

export function ZineFooter() {
  return (
    <footer className="zine-zigzag-top zine-on-blue bg-(--zine-blue) pt-16 pb-10 text-(--zine-paper)">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-2 md:items-end">
        <p className="font-display text-6xl leading-[0.85] uppercase sm:text-8xl">
          <Overprint text={m.app_name()} tone="paper" />
        </p>
        <div className="zine-mono space-y-2 text-sm md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.design_zine_colophon()}</p>
          <p>{m.placeholder_photos_note()}</p>
          <p>
            <Link
              className="inline-block py-2 underline decoration-(--zine-pink) decoration-2 underline-offset-4"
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
