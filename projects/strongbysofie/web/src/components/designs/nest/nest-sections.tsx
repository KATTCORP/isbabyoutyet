import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import {
  MapsLink,
  NestIcon,
  NestPhoto,
  RingBadge,
  Rings,
  SectionHeading,
} from "@/components/designs/nest/nest-ui";
import type { NestIconName } from "@/components/designs/nest/nest-ui";
import { photos } from "@/lib/placeholder-photos";
import type { Photo } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

type Pillar = {
  readonly body: () => string;
  readonly icon: NestIconName;
  readonly title: () => string;
};

const pillars = [
  { body: m.pillar_technique_body, icon: "glove", title: m.pillar_technique },
  { body: m.pillar_strength_body, icon: "strength", title: m.pillar_strength },
  { body: m.pillar_cardio_body, icon: "cardio", title: m.pillar_cardio },
  { body: m.pillar_mobility_body, icon: "mobility", title: m.pillar_mobility },
] as const satisfies ReadonlyArray<Pillar>;

/** Pillar `index` lights up its own quarter; the four together close the circle. */
function QuarterRing(props: { readonly index: number }) {
  return (
    <svg aria-hidden="true" className="absolute inset-0 size-full -rotate-90" viewBox="0 0 80 80">
      <circle cx="40" cy="40" fill="none" r="37" stroke="var(--nest-sage)" strokeWidth="2" />
      <circle
        cx="40"
        cy="40"
        fill="none"
        pathLength="100"
        r="37"
        stroke="var(--nest-forest)"
        strokeDasharray="22 78"
        strokeDashoffset={-(props.index * 25 + 1.5)}
        strokeLinecap="round"
        strokeWidth="4"
      />
    </svg>
  );
}

export function NestTraining() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28" id="training">
      <div className="grid gap-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16">
        <SectionHeading kicker={m.design_nest_training_kicker()} title={m.training_title()}>
          <p className="mt-6 text-lg text-(--nest-muted)">{m.training_body()}</p>
          <p className="mt-6 rounded-[1.75rem] bg-(--nest-sage-soft) p-6 text-lg font-medium">
            {m.training_goal()}
          </p>
        </SectionHeading>
        <div className="relative mx-auto aspect-square w-full max-w-md">
          <Rings className="absolute inset-0 size-full" />
          <NestPhoto
            className="absolute top-[9%] left-[9%] w-[66%] aspect-square"
            eager={false}
            imageClassName="object-[60%_50%]"
            photo={photos.padKick}
          />
          <NestPhoto
            className="absolute right-[4%] bottom-[6%] w-[42%] aspect-square shadow-[0_0_0_0.5rem_var(--nest-bg)]"
            eager={false}
            imageClassName="object-center"
            photo={photos.glovesUp}
          />
        </div>
      </div>

      <h3 className="nest-heading mt-20 text-center text-[clamp(1.6rem,4vw,2.25rem)]">
        {m.design_nest_pillars_title()}
      </h3>
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {pillars.map((pillar, index) => (
          <li
            className="flex flex-col items-center rounded-[2rem] bg-(--nest-card) px-3 py-6 text-center shadow-[0_1px_0_var(--nest-oat)] sm:px-6 sm:py-8"
            key={pillar.title()}
          >
            <span className="relative flex size-20 items-center justify-center text-(--nest-forest)">
              <QuarterRing index={index} />
              <NestIcon className="size-8" name={pillar.icon} />
            </span>
            <h4 className="mt-5 text-xl font-semibold">{pillar.title()}</h4>
            <p className="mt-2 text-[0.95rem] text-(--nest-muted) sm:text-base">{pillar.body()}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NestBabies() {
  return (
    <section className="px-3 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-12 overflow-hidden rounded-[2.5rem] bg-(--nest-peach-soft) px-5 py-14 sm:px-10 md:grid-cols-[0.9fr_1.1fr] md:items-center md:gap-14 md:py-20 lg:px-16">
        <div className="relative mx-auto w-full max-w-sm">
          <NestPhoto
            className="aspect-square w-full"
            eager={false}
            imageClassName="object-center"
            photo={photos.babyFeet}
          />
          <RingBadge
            className="absolute -right-2 -bottom-4 w-[38%] sm:-right-6"
            text={m.design_nest_hero_ring()}
          />
        </div>
        <div>
          <p className="nest-kicker">{m.design_nest_babies_kicker()}</p>
          <h2 className="nest-heading mt-4 text-[clamp(2.1rem,6vw,3.4rem)]">{m.babies_title()}</h2>
          <p className="mt-6 max-w-xl text-lg text-(--nest-ink)">{m.babies_body()}</p>
        </div>
      </div>
    </section>
  );
}

const ringPhotos = [
  photos.babyHold,
  photos.sparring,
  photos.blueGloves,
  photos.floorWork,
  photos.kickBag,
  photos.glovesPortrait,
] as const satisfies ReadonlyArray<Photo>;

export function NestCommunity() {
  return (
    <section className="mx-auto grid max-w-6xl gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-2 lg:items-center">
      <SectionHeading kicker={m.design_nest_community_kicker()} title={m.community_title()}>
        <p className="mt-6 max-w-lg text-lg text-(--nest-muted)">{m.community_body()}</p>
        <a
          className="nest-lift mt-8 inline-flex min-h-12 items-center gap-2.5 rounded-full border-2 border-(--nest-forest) px-5 font-semibold text-(--nest-forest) hover:bg-(--nest-sage-soft)"
          href={INSTAGRAM_URL}
        >
          <NestIcon className="size-5" name="instagram" />
          {m.design_nest_community_cta({ handle: INSTAGRAM_HANDLE })}
        </a>
      </SectionHeading>

      <div className="nest-orbit mx-auto w-full max-w-md">
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          fill="none"
          viewBox="0 0 100 100"
        >
          <circle
            cx="50"
            cy="50"
            r="37"
            stroke="var(--nest-eucalyptus)"
            strokeDasharray="0.4 2.2"
            strokeLinecap="round"
            strokeWidth="0.8"
          />
        </svg>
        <div className="absolute inset-0 m-auto flex size-[38%] flex-col items-center justify-center rounded-full bg-(--nest-sage) text-(--nest-forest-deep)">
          <NestIcon className="size-1/3" name="heart" />
        </div>
        <ul>
          {ringPhotos.map((photo) => (
            <li className="nest-orbit__face" key={photo.src}>
              <NestPhoto
                className="size-full"
                eager={false}
                imageClassName="object-center"
                photo={photo}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function NestAbout() {
  return (
    <section className="bg-(--nest-sand)" id="about">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 sm:py-28 md:grid-cols-[0.8fr_1.2fr] md:items-center md:gap-16">
        <div className="relative mx-auto aspect-square w-full max-w-sm">
          <Rings className="absolute inset-0 size-full rotate-[160deg]" />
          <NestPhoto
            className="absolute inset-[11%] aspect-square"
            eager={false}
            imageClassName="object-[50%_30%]"
            photo={photos.bagWall}
          />
        </div>
        <SectionHeading kicker={m.design_nest_about_kicker()} title={m.about_title()}>
          <p className="mt-6 text-lg">{m.about_body()}</p>
          <p className="mt-6 text-2xl font-medium text-(--nest-rose-ink)">
            {m.design_nest_signature()}
          </p>
          <p className="mt-4 text-sm text-(--nest-muted)">{m.about_placeholder_note()}</p>
        </SectionHeading>
      </div>
    </section>
  );
}

export function NestPersonalTraining() {
  return (
    <section className="mx-auto max-w-5xl px-4 pt-20 sm:px-6 sm:pt-28">
      <div className="grid gap-6 rounded-[2.5rem] bg-(--nest-sage-soft) p-7 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-8 sm:p-10">
        <span className="flex size-16 items-center justify-center rounded-full bg-(--nest-card) text-(--nest-forest)">
          <NestIcon className="size-8" name="glove" />
        </span>
        <div>
          <p className="nest-kicker">{m.design_nest_pt_kicker()}</p>
          <h2 className="nest-heading mt-3 text-[clamp(1.8rem,4vw,2.4rem)]">{m.pt_title()}</h2>
          <p className="mt-3 text-lg text-(--nest-muted)">{m.pt_body()}</p>
        </div>
        <a
          className="nest-lift inline-flex min-h-12 items-center justify-center gap-2 justify-self-start rounded-full bg-(--nest-forest) px-6 font-semibold text-(--nest-card) hover:bg-(--nest-forest-deep)"
          href={MAILTO}
        >
          <NestIcon className="size-5" name="mail" />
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
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

export function NestFaq() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-28" id="faq">
      <div className="text-center">
        <p className="nest-kicker">{m.design_nest_faq_kicker()}</p>
        <h2 className="nest-heading mt-4 text-[clamp(2.1rem,6vw,3.4rem)]">{m.faq_title()}</h2>
      </div>
      <div className="mt-12 grid gap-3">
        {faqs.map((faq) => (
          <details
            className="nest-faq rounded-[1.75rem] bg-(--nest-card) shadow-[0_1px_0_var(--nest-oat)] open:bg-(--nest-sage-soft)"
            key={faq.question()}
          >
            <summary className="flex min-h-16 items-center justify-between gap-4 rounded-[1.75rem] px-5 py-4 text-lg font-medium sm:px-7">
              <span>{faq.question()}</span>
              <span className="nest-faq__toggle flex size-9 shrink-0 items-center justify-center rounded-full bg-(--nest-sage-soft) text-(--nest-forest)">
                <NestIcon className="size-5" name="plus" />
              </span>
            </summary>
            <p className="px-5 pb-6 text-(--nest-muted) sm:px-7">{faq.answer()}</p>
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
    <section className="mx-auto max-w-6xl px-4 sm:px-6">
      <div className="rounded-[2.5rem] border border-(--nest-oat) p-7 sm:p-10 lg:p-12">
        <p className="nest-kicker">{m.design_nest_terms_kicker()}</p>
        <h2 className="nest-heading mt-3 text-[clamp(1.8rem,4vw,2.4rem)]">{m.terms_title()}</h2>
        <ol className="mt-8 grid gap-x-12 gap-y-5 text-[0.95rem] text-(--nest-muted) md:grid-cols-2">
          {terms.map((term, index) => (
            <li className="flex gap-4" key={term()}>
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-(--nest-sand) text-sm font-semibold text-(--nest-forest)"
              >
                {index + 1}
              </span>
              <span className="pt-1">{term()}</span>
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

export function NestContact(props: ContactProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28" id="contact">
      <SectionHeading kicker={m.design_nest_contact_kicker()} title={m.contact_title()}>
        <p className="mt-5 text-lg text-(--nest-muted)">{m.contact_body()}</p>
      </SectionHeading>
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        <li>
          <a
            className="nest-lift nest-card-focus flex h-full items-center gap-4 rounded-[2rem] bg-(--nest-sage-soft) p-6 hover:bg-(--nest-sage)"
            href={MAILTO}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--nest-card) text-(--nest-forest)">
              <NestIcon className="size-6" name="mail" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm text-(--nest-muted)">{m.contact_email_label()}</span>
              <span className="block text-lg font-semibold break-all">{CONTACT_EMAIL}</span>
            </span>
          </a>
        </li>
        <li>
          <a
            className="nest-lift nest-card-focus flex h-full items-center gap-4 rounded-[2rem] bg-(--nest-peach-soft) p-6 hover:bg-(--nest-peach)"
            href={INSTAGRAM_URL}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--nest-card) text-(--nest-rose-ink)">
              <NestIcon className="size-6" name="instagram" />
            </span>
            <span>
              <span className="block text-sm text-(--nest-muted)">
                {m.contact_instagram_label()}
              </span>
              <span className="block text-lg font-semibold">
                {m.design_nest_handle({ handle: INSTAGRAM_HANDLE })}
              </span>
            </span>
          </a>
        </li>
        <li className="rounded-[2rem] border border-(--nest-oat) p-6">
          <p className="text-sm text-(--nest-muted)">{m.design_nest_venue_label()}</p>
          <MapsLink className="mt-2 rounded-2xl text-lg" venue={props.venue} />
        </li>
      </ul>
    </section>
  );
}

export function NestFooter() {
  return (
    <footer className="bg-(--nest-forest-deep) text-(--nest-bg)">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="nest-heading text-[clamp(2.4rem,7vw,4rem)]">{m.app_name()}</p>
          <p className="mt-3 text-lg text-(--nest-sage)">{m.design_nest_colophon()}</p>
        </div>
        <div className="space-y-1.5 text-[0.95rem] text-(--nest-sage-soft) md:text-right">
          <p>{m.footer_made_with()}</p>
          <p>{m.placeholder_photos_note()}</p>
          <p>
            <Link
              className="inline-block py-2 underline decoration-(--nest-eucalyptus) underline-offset-4 hover:decoration-(--nest-peach) focus-visible:outline-(--nest-peach)"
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
