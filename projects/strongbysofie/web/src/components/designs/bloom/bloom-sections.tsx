import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import {
  BloomArchMark,
  BloomArrow,
  BloomExternal,
  BloomPlus,
} from "@/components/designs/bloom/bloom-ornaments";
import { BloomArch } from "@/components/designs/bloom/bloom-ui";
import { ReelVideo } from "@/components/reel-video";
import { googleMapsUrl } from "@/lib/maps";
import { photos, reels } from "@/lib/photos";
import type { Photo } from "@/lib/photos";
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

/**
 * The strength spread: a plum field behind a doorway, a punch into the red
 * bag with a smile over the pads beside it, four numbered parts.
 */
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
                <BloomArch className="[--focus:50%_30%]" eager={false} photo={photos.bagHook} />
              </div>
              <BloomArch
                className="bloom-arch--rim absolute bottom-0 left-0 w-[40%] [--arch-aspect:0.74] [--rim:var(--bloom-plum)] [--focus:50%_18%]"
                eager={false}
                photo={photos.smilePads}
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

type ArcadeWindow = {
  readonly caption: () => string;
  /** The `--focus` that keeps every face under the curve of the arch. */
  readonly crop: string;
  readonly photo: Photo;
};

/**
 * In this order no face sits in the left edge of a window, which is the
 * sliver that peeks in beside its neighbour on a phone.
 */
const arcade = [
  {
    caption: m.design_bloom_arcade_playmat,
    crop: "[--focus:50%_60%]",
    photo: photos.playmat,
  },
  {
    caption: m.design_bloom_arcade_tyres,
    crop: "[--focus:50%_40%]",
    photo: photos.tyreBabies,
  },
  {
    caption: m.design_bloom_arcade_carry,
    crop: "[--focus:62%_40%]",
    photo: photos.babyOnHip,
  },
  {
    caption: m.design_bloom_arcade_between,
    crop: "[--focus:50%_50%]",
    photo: photos.padsOverBaby,
  },
  {
    caption: m.design_bloom_arcade_weights,
    crop: "[--focus:50%_50%]",
    photo: photos.weightsToddler,
  },
] as const satisfies ReadonlyArray<ArcadeWindow>;

/**
 * Babies are welcome, and here they are: an arcade of five small arched
 * windows onto the mat, each with a line from Sofie under it. A row you
 * swipe along on a phone, a colonnade across the field on a wide screen.
 */
export function BloomBabies() {
  return (
    <section className="bloom-field--apricot">
      <div className={`py-20 lg:py-28 ${COLUMN}`}>
        <div className="lg:grid lg:grid-cols-12 lg:items-end lg:gap-x-8">
          <h2 className="bloom-display bloom-title text-(--bloom-plum) lg:col-span-7">
            {m.babies_title()}
          </h2>
          <p className="mt-7 max-w-[35rem] text-lg leading-relaxed lg:col-span-5 lg:mt-0 lg:pb-2 lg:text-xl">
            {m.babies_body()}
          </p>
        </div>
        <h3 className="bloom-italic mt-12 text-[1.6rem] leading-tight text-(--bloom-plum) sm:text-[2rem] lg:mt-16">
          {m.design_bloom_arcade_title()}
        </h3>
        <ul className="bloom-arcade mt-6">
          {arcade.map((window) => (
            <li key={window.photo.src}>
              <figure>
                <BloomArch className={window.crop} eager={false} photo={window.photo} />
                <figcaption className="bloom-italic">{window.caption()}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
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
        <BloomArch className="[--focus:50%_45%]" eager={false} photo={photos.padsAndToys} />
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

/**
 * The group chat lives on Instagram, and so does this: Sofie's own clip of a
 * mums' class, looping in a doorway. The page's one film.
 */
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
        <figure className="mt-14 ml-auto w-[78%] max-w-[24rem] lg:col-span-4 lg:col-start-9 lg:mt-0 lg:w-full lg:max-w-none">
          <div className="bloom-echo [--arch-aspect:0.6] [--echo:var(--bloom-terracotta)]">
            <ReelVideo className="bloom-arch" reel={reels.mammatraning} />
          </div>
          <figcaption className="bloom-italic mt-7 text-[1.35rem] leading-tight text-balance text-(--bloom-plum) lg:mt-10 lg:text-[1.6rem]">
            {m.design_bloom_reel_caption()}
          </figcaption>
        </figure>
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
        <BloomArch className="[--focus:50%_42%]" eager={false} photo={photos.sofieSelfie} />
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

/**
 * One to one: Sofie holding pads for one woman, in an arch that stands on the
 * terracotta card and rises out of its top edge.
 */
export function BloomPersonalTraining() {
  return (
    <section className={`pt-10 lg:pt-16 ${COLUMN}`}>
      <div className="bloom-field--terracotta rounded-[2rem] px-7 pb-10 sm:px-12 sm:pb-14 lg:grid lg:grid-cols-[15rem_1fr_auto] lg:items-end lg:gap-x-12">
        <BloomArch
          className="bloom-arch--rim -mt-10 w-[58%] max-w-[15rem] [--arch-aspect:0.74] [--focus:50%_0%] [--rim:var(--bloom-terracotta)] lg:-mt-16 lg:w-full"
          eager={false}
          photo={photos.padsMural}
        />
        <div className="mt-8 lg:mt-14">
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
          <p>{m.photos_note()}</p>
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
