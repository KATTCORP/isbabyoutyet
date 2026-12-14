import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";
import type { ComponentType } from "react";

import {
  BloomArrow,
  BloomExternal,
  BloomFeet,
  BloomFlower,
  BloomGlove,
  BloomHeart,
  BloomLeaf,
  BloomPin,
  BloomPlus,
  BloomSprig,
  BloomWave,
} from "@/components/designs/bloom/bloom-ornaments";
import { BloomPhoto, SectionIntro } from "@/components/designs/bloom/bloom-ui";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/placeholder-photos";
import type { Photo } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

type Pillar = {
  readonly body: () => string;
  readonly icon: ComponentType<{ readonly className: string }>;
  readonly title: () => string;
};

const pillars = [
  { body: m.pillar_technique_body, icon: BloomGlove, title: m.pillar_technique },
  { body: m.pillar_strength_body, icon: BloomFlower, title: m.pillar_strength },
  { body: m.pillar_cardio_body, icon: BloomHeart, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, icon: BloomLeaf, title: m.pillar_mobility },
] as const satisfies ReadonlyArray<Pillar>;

const pillarWashes = [
  "bg-(--bloom-blush)",
  "bg-(--bloom-apricot-soft)",
  "bg-(--bloom-plum-soft)",
  "bg-(--bloom-oat)",
] as const;

export function BloomTraining() {
  return (
    <section className="mx-auto max-w-6xl scroll-mt-6 px-5 py-20 sm:px-8 sm:py-24" id="training">
      <div className="grid gap-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
        <SectionIntro eyebrow={m.design_bloom_training_eyebrow()} title={m.training_title()}>
          <p className="mt-6 text-lg leading-relaxed">{m.training_body()}</p>
          <p className="bloom-italic mt-7 border-l-2 border-(--bloom-blush-deep) pl-5 text-xl leading-relaxed text-(--bloom-plum) sm:text-[1.4rem]">
            {m.training_goal()}
          </p>
        </SectionIntro>
        <div className="relative mx-auto w-full max-w-sm">
          <span
            aria-hidden="true"
            className="bloom-blob bloom-blob--b absolute -inset-6 bg-(--bloom-plum-soft)"
          />
          <BloomPhoto
            className="bloom-arch bloom-ringed relative aspect-[3/4]"
            eager={false}
            photo={photos.kickBag}
          />
          <BloomPhoto
            className="bloom-round absolute -right-4 -bottom-6 size-32 border-[6px] border-(--bloom-paper) sm:-right-10 sm:size-40"
            eager={false}
            photo={photos.glovesDetail}
          />
        </div>
      </div>

      <h3 className="bloom-serif mt-20 text-3xl text-(--bloom-plum) sm:text-4xl">
        {m.design_bloom_pillars_title()}
      </h3>
      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {pillars.map((pillar, index) => (
          <li
            className={`rounded-[2rem] px-6 pt-6 pb-7 ${pillarWashes[index % pillarWashes.length]}`}
            key={pillar.title()}
          >
            <span className="grid size-14 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-terracotta)">
              <pillar.icon className="size-8" />
            </span>
            <h4 className="bloom-serif mt-5 text-2xl text-(--bloom-plum)">{pillar.title()}</h4>
            <p className="mt-2 leading-relaxed">{pillar.body()}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BloomBabies() {
  return (
    <section>
      <BloomWave fill="var(--bloom-apricot-soft)" flip={false} />
      <div className="bg-(--bloom-apricot-soft) py-16 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:items-center">
          <div className="relative mx-auto w-full max-w-[19rem] sm:max-w-sm">
            <span aria-hidden="true" className="bloom-blob absolute -inset-5 bg-(--bloom-blush)" />
            <BloomPhoto
              className="bloom-pebble relative aspect-square"
              eager={false}
              photo={photos.babyFeet}
            />
            <span className="absolute -top-3 -right-2 grid size-20 rotate-6 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-terracotta) shadow-[0_14px_30px_-20px_rgb(90_39_71/0.6)]">
              <BloomFeet className="size-11" />
            </span>
          </div>
          <div>
            <p className="bloom-eyebrow">{m.design_bloom_babies_eyebrow()}</p>
            <h2 className="bloom-serif mt-4 text-balance text-[clamp(2.25rem,7vw,3.75rem)] leading-[1.05] text-(--bloom-plum)">
              {m.babies_title()}
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed">{m.babies_body()}</p>
          </div>
        </div>
      </div>
      <BloomWave fill="var(--bloom-apricot-soft)" flip />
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

export function BloomBringAndVenue(props: BringAndVenueProps) {
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-5 py-20 sm:px-8 sm:py-24 md:grid-cols-2 md:gap-8">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-(--bloom-oat) px-7 py-9 sm:px-10 sm:py-11">
        <BloomSprig className="absolute -right-2 -bottom-6 h-56 w-20 rotate-12 text-(--bloom-sage)/70" />
        <h2 className="bloom-serif text-[2rem] leading-tight text-(--bloom-plum) sm:text-[2.5rem]">
          {m.bring_title()}
        </h2>
        <p className="mt-3 text-lg leading-relaxed">{m.bring_intro()}</p>
        <ul className="mt-6 grid gap-3 pr-10">
          {bringItems.map((item) => (
            <li className="flex items-start gap-3 text-lg leading-snug" key={item()}>
              <BloomLeaf className="mt-0.5 size-6 shrink-0 text-(--bloom-sage)" />
              <span>{item()}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="bloom-card overflow-hidden rounded-[2.5rem]">
        <BloomPhoto
          className="aspect-[16/8] overflow-hidden"
          eager={false}
          photo={photos.padKick}
        />
        <div className="px-7 pt-8 pb-9 sm:px-10">
          <h2 className="bloom-serif text-[2rem] leading-tight text-(--bloom-plum) sm:text-[2.5rem]">
            {m.venue_title()}
          </h2>
          <p className="mt-3 text-lg leading-relaxed">{m.venue_body()}</p>
          <a
            aria-label={m.design_bloom_open_map_venue({
              address: props.venue.address,
              venue: props.venue.name,
            })}
            className="mt-6 flex items-center gap-4 rounded-3xl bg-(--bloom-blush) px-5 py-4 transition-colors hover:bg-(--bloom-blush-deep)"
            href={googleMapsUrl(props.venue)}
            rel="noopener noreferrer"
            target="_blank"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-terracotta)">
              <BloomPin className="size-6" />
            </span>
            <address className="flex-1 not-italic">
              <span className="font-bold">{props.venue.name}</span>
              <br />
              {props.venue.address}
              <br />
              {props.venue.city}
            </address>
            <span className="flex items-center gap-1 text-sm font-bold text-(--bloom-plum)">
              <span className="hidden sm:inline">{m.design_bloom_open_map()}</span>
              <BloomExternal className="size-5" />
            </span>
          </a>
        </div>
      </section>
    </div>
  );
}

const communityPhotos = [
  { frame: "bloom-arch aspect-[3/4]", photo: photos.glovesUp },
  { frame: "bloom-round aspect-square", photo: photos.blueGloves },
  { frame: "bloom-pebble aspect-[3/4]", photo: photos.bagWall },
] as const satisfies ReadonlyArray<{ readonly frame: string; readonly photo: Photo }>;

export function BloomCommunity() {
  return (
    <section>
      <BloomWave fill="var(--bloom-plum)" flip={false} />
      <div className="bg-(--bloom-plum) py-16 text-[#fbf1ec] sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-14 px-5 sm:px-8 md:grid-cols-2 md:items-center">
          <div>
            <p className="bloom-eyebrow text-(--bloom-apricot)">{m.contact_instagram_label()}</p>
            <h2 className="bloom-serif mt-4 text-balance text-[clamp(2.25rem,7vw,3.5rem)] leading-[1.05]">
              {m.community_title()}
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-[#f3e3e6]">
              {m.community_body()}
            </p>
            <a
              className="bloom-button mt-9 bg-(--bloom-apricot) text-lg text-(--bloom-plum) hover:bg-(--bloom-apricot-soft)"
              href={INSTAGRAM_URL}
            >
              <BloomHeart className="size-5" />
              {m.design_bloom_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </div>
          <ul className="grid grid-cols-3 items-end gap-3 sm:gap-5">
            {communityPhotos.map((item, index) => (
              <li className={index === 1 ? "pb-10" : ""} key={item.photo.src}>
                <BloomPhoto className={item.frame} eager={false} photo={item.photo} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      <BloomWave fill="var(--bloom-plum)" flip />
    </section>
  );
}

export function BloomAbout() {
  return (
    <section
      className="mx-auto grid max-w-6xl scroll-mt-6 gap-16 px-5 py-20 sm:px-8 sm:py-24 md:grid-cols-[0.85fr_1.15fr] md:items-center md:gap-20"
      id="about"
    >
      <div className="relative mx-auto w-full max-w-[19rem] sm:max-w-sm">
        <span
          aria-hidden="true"
          className="bloom-blob absolute -inset-x-6 top-12 -bottom-6 bg-(--bloom-blush)"
        />
        <BloomSprig className="bloom-sway absolute -top-6 -right-8 h-40 w-14 text-(--bloom-sage)" />
        <BloomPhoto
          className="bloom-arch bloom-ringed relative aspect-[4/5]"
          eager={false}
          photo={photos.blueGloves}
        />
      </div>
      <div>
        <SectionIntro eyebrow={m.design_bloom_about_eyebrow()} title={m.about_title()}>
          <p className="mt-6 text-lg leading-relaxed">{m.about_body()}</p>
        </SectionIntro>
        <p className="bloom-serif bloom-italic mt-7 text-3xl text-(--bloom-terracotta)">
          {m.design_bloom_signature()}
        </p>
        <p className="mt-5 text-sm text-(--bloom-muted)">{m.about_placeholder_note()}</p>
      </div>
    </section>
  );
}

export function BloomPersonalTraining() {
  return (
    <section className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-(--bloom-apricot-soft) px-7 py-10 sm:px-12 sm:py-12">
        <span
          aria-hidden="true"
          className="bloom-blob absolute -top-20 -right-16 -z-10 size-64 bg-(--bloom-apricot)/60"
        />
        <div className="grid gap-7 md:grid-cols-[auto_1fr_auto] md:items-center md:gap-10">
          <span className="grid size-16 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-terracotta)">
            <BloomGlove className="size-9" />
          </span>
          <div>
            <h2 className="bloom-serif text-[2rem] leading-tight text-(--bloom-plum) sm:text-[2.5rem]">
              {m.pt_title()}
            </h2>
            <p className="mt-2 max-w-xl text-lg leading-relaxed">{m.pt_body()}</p>
          </div>
          <a className="bloom-button bloom-button--plum justify-self-start text-lg" href={MAILTO}>
            {m.pt_cta()}
            <BloomArrow className="size-5" />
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

export function BloomFaq() {
  return (
    <section
      className="mx-auto grid max-w-6xl scroll-mt-6 gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16"
      id="faq"
    >
      <div className="lg:sticky lg:top-10 lg:self-start">
        <SectionIntro eyebrow={m.design_bloom_faq_eyebrow()} title={m.faq_title()}>
          <p className="mt-5 text-lg leading-relaxed">{m.design_bloom_faq_more()}</p>
        </SectionIntro>
        <a className="bloom-link mt-5 inline-block text-lg" href={MAILTO}>
          {CONTACT_EMAIL}
        </a>
      </div>
      <div className="grid gap-3">
        {faqs.map((faq) => (
          <details
            className="bloom-faq rounded-[1.75rem] bg-(--bloom-oat) transition-colors"
            key={faq.question()}
          >
            <summary className="flex min-h-16 items-center justify-between gap-4 rounded-[1.75rem] px-6 py-4 text-lg leading-snug font-bold hover:text-(--bloom-plum)">
              <span>{faq.question()}</span>
              <span className="bloom-faq__icon grid size-9 shrink-0 place-items-center rounded-full bg-(--bloom-card) text-(--bloom-plum)">
                <BloomPlus className="size-5" />
              </span>
            </summary>
            <p className="px-6 pb-6 text-lg leading-relaxed">{faq.answer()}</p>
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
    <section className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="rounded-[2.5rem] border border-(--bloom-plum)/15 px-7 py-10 sm:px-12 sm:py-12">
        <p className="bloom-eyebrow">{m.design_bloom_small_print()}</p>
        <h2 className="bloom-serif mt-3 text-[2rem] text-(--bloom-plum) sm:text-[2.5rem]">
          {m.terms_title()}
        </h2>
        <ol className="mt-8 grid gap-x-12 gap-y-6 md:grid-cols-2">
          {terms.map((term, index) => (
            <li className="flex gap-4 leading-relaxed" key={term()}>
              <span
                aria-hidden="true"
                className="bloom-serif grid size-9 shrink-0 place-items-center rounded-full bg-(--bloom-blush) text-lg text-(--bloom-plum)"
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

export function BloomContact() {
  return (
    <section
      className="mx-auto max-w-4xl scroll-mt-6 px-5 pt-24 pb-24 text-center sm:px-8"
      id="contact"
    >
      <BloomHeart className="mx-auto size-10 text-(--bloom-terracotta)" />
      <p className="bloom-eyebrow mt-5 justify-center">{m.design_bloom_contact_eyebrow()}</p>
      <h2 className="bloom-serif mt-4 text-balance text-[clamp(2.4rem,8vw,4.25rem)] leading-[1.04] text-(--bloom-plum)">
        {m.contact_title()}
      </h2>
      <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed sm:text-xl">{m.contact_body()}</p>
      <ul className="mt-10 flex flex-col items-stretch justify-center gap-4 sm:flex-row sm:items-center">
        <li>
          <a className="bloom-button bloom-button--plum w-full text-lg sm:w-auto" href={MAILTO}>
            <span className="sr-only">{m.contact_email_label()}</span>
            {CONTACT_EMAIL}
          </a>
        </li>
        <li>
          <a
            className="bloom-button bloom-button--soft w-full text-lg sm:w-auto"
            href={INSTAGRAM_URL}
          >
            <span className="sr-only">{m.contact_instagram_label()}</span>
            {m.design_bloom_handle({ handle: INSTAGRAM_HANDLE })}
          </a>
        </li>
      </ul>
    </section>
  );
}

export function BloomFooter() {
  return (
    <footer>
      <BloomWave fill="var(--bloom-oat)" flip={false} />
      <div className="bg-(--bloom-oat) pt-10 pb-12">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-8 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="flex items-center gap-3">
              <BloomFlower className="size-10 text-(--bloom-terracotta)" />
              <span className="bloom-serif text-4xl text-(--bloom-plum) sm:text-5xl">
                {m.app_name()}
              </span>
            </p>
            <p className="bloom-italic mt-3 text-xl text-(--bloom-plum)">
              {m.design_bloom_footer_tagline()}
            </p>
          </div>
          <div className="space-y-1.5 text-sm text-(--bloom-muted) md:text-right">
            <p>{m.footer_made_with()}</p>
            <p>{m.placeholder_photos_note()}</p>
            <p>
              <Link className="bloom-link inline-block py-2" to="/designs">
                {m.design_bloom_back()}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
