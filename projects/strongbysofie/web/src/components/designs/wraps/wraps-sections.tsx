import type { CourseVenue } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { WrapEnd, WrapRun } from "@/components/designs/wraps/wraps-ribbon";
import {
  InstagramIcon,
  MailIcon,
  PinIcon,
  TabHook,
  WrapsPhoto,
  WrapsSection,
} from "@/components/designs/wraps/wraps-ui";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/photos";
import type { Photo } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

/**
 * Her caption, full-bleed in berry: the one loud moment on the page. Beside
 * it the real thing, a hand being wrapped, with the slogan sewn across it.
 */
export function WrapsStatement() {
  return (
    <WrapsSection
      className="wraps-dark bg-(--wr-berry) py-20 text-(--wr-cream) lg:py-28"
      cross={false}
      id={null}
      run="right"
    >
      <div className="grid gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1fr)_16rem] xl:items-center">
        <div>
          <h2 className="wraps-display wraps-statement">{m.tagline_show_them()}</h2>
          <p className="mt-9 max-w-xl text-xl leading-snug font-medium lg:mt-12 lg:text-2xl">
            {m.tagline_body()}
          </p>
        </div>
        <figure className="relative mx-auto w-[68%] max-w-64 rotate-2 lg:mr-4 lg:-mt-32 xl:m-0 xl:w-full">
          <WrapsPhoto
            className="wraps-photo--soft aspect-[4/5] shadow-[0_30px_50px_-30px_rgb(43_18_48/0.9)] [&_img]:object-[35%_68%]"
            eager={false}
            photo={photos.wrapping}
          />
          <figcaption className="wraps-label wraps-band wraps-slogan">
            {m.design_wraps_slogan()}
          </figcaption>
        </figure>
      </div>
    </WrapsSection>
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

/** What a session is, and its four parts as four big words between seams. */
export function WrapsTraining() {
  return (
    <WrapsSection className="pt-20 lg:pt-28" cross id="training" run="right">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="wraps-display wraps-h2">{m.training_title()}</h2>
          <p className="wraps-measure mt-7">{m.training_body()}</p>
          <p className="wraps-measure mt-5 font-semibold text-(--wr-plum)">{m.training_goal()}</p>
        </div>
        <div className="relative mx-auto w-[86%] max-w-sm lg:w-full lg:rotate-1">
          <WrapsPhoto
            className="wraps-photo--soft aspect-[4/5] [&_img]:object-[50%_92%]"
            eager={false}
            photo={photos.guardUp}
          />
          <span aria-hidden="true" className="wraps-band wraps-tape wraps-tape--tl" />
          <span aria-hidden="true" className="wraps-band wraps-tape wraps-tape--br" />
        </div>
      </div>

      <ul className="wraps-seamed mt-14 border-y-2 border-dashed border-(--wr-berry)/30 lg:mt-20">
        {pillars.map((pillar) => (
          <li
            className="grid items-baseline gap-x-10 gap-y-1 py-5 lg:grid-cols-[1.1fr_1fr] lg:py-6"
            key={pillar.title()}
          >
            <h3 className="wraps-display text-[clamp(3rem,13vw,5.75rem)] text-(--wr-berry)">
              {pillar.title()}
            </h3>
            <p className="wraps-measure lg:text-xl">{pillar.body()}</p>
          </li>
        ))}
      </ul>
    </WrapsSection>
  );
}

type Message = () => string;

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<Message>;

type RollPhoto = {
  readonly caption: () => string;
  /** Where the 9:16 frame sits on the photo, as an `object-position` utility. */
  readonly crop: string;
  readonly photo: Photo;
};

const roll = [
  {
    caption: m.design_wraps_roll_pads,
    crop: "[&_img]:object-[45%_50%]",
    photo: photos.padsOverBaby,
  },
  {
    caption: m.design_wraps_roll_hip,
    crop: "[&_img]:object-[30%_50%]",
    photo: photos.babyOnHip,
  },
  {
    caption: m.design_wraps_roll_crawl,
    crop: "[&_img]:object-[50%_50%]",
    photo: photos.crawlTogether,
  },
  {
    caption: m.design_wraps_roll_tyres,
    crop: "[&_img]:object-[50%_50%]",
    photo: photos.tyreBabiesLaugh,
  },
] as const satisfies ReadonlyArray<RollPhoto>;

/**
 * The wrap, unrolled: her tall phone photos hang from one length of it, each
 * whole, each with a woven label saying what is in it. A phone swipes along
 * the roll; a wide screen shows all of it.
 */
function WrapsRoll() {
  return (
    <div className="wraps-roll">
      <ul aria-label={m.design_wraps_roll_label()} className="wraps-roll__strip">
        {roll.map((item) => (
          <li className="wraps-roll__item" key={item.photo.src}>
            <figure>
              <WrapsPhoto
                className={`wraps-roll__photo aspect-[9/16] ${item.crop}`}
                eager={false}
                photo={item.photo}
              />
              <figcaption className="wraps-label wraps-band wraps-band--paper wraps-roll__caption">
                {item.caption()}
              </figcaption>
            </figure>
          </li>
        ))}
        <li aria-hidden="true" className="wraps-band wraps-roll__band" />
      </ul>
    </div>
  );
}

/** Babies come along: the roll of photos shows it, then what to pack on a tag in butter. */
export function WrapsBabies() {
  return (
    <WrapsSection className="bg-(--wr-blush) py-20 lg:py-28" cross={false} id="babies" run="left">
      <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[1fr_1.05fr] lg:items-end">
        <h2 className="wraps-display wraps-h2 wraps-h2--small">{m.babies_title()}</h2>
        <p className="wraps-measure">{m.babies_body()}</p>
      </div>

      <WrapsRoll />

      <div className="wraps-tag wraps-tag--butter mt-16 grid gap-x-12 gap-y-6 px-7 py-9 text-(--wr-plum) sm:px-10 lg:mt-20 lg:rotate-[0.6deg] lg:grid-cols-[auto_1fr_1.2fr] lg:items-center lg:px-14 lg:py-11">
        <WrapsPhoto
          className="wraps-photo--soft size-40 -rotate-3 rounded-[1.75rem] shadow-[0_18px_26px_-18px_rgb(74_19_56/0.7)] lg:size-48 [&_img]:object-[50%_60%]"
          eager={false}
          photo={photos.padsAndToys}
        />
        <div>
          <h2 className="wraps-display wraps-h2 wraps-h2--small">{m.bring_title()}</h2>
          <p className="mt-4 font-semibold">{m.bring_intro()}</p>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-1 xl:grid-cols-2">
          {bringItems.map((item) => (
            <li className="wraps-stitch-mark font-semibold" key={item()}>
              {item()}
            </li>
          ))}
        </ul>
      </div>
    </WrapsSection>
  );
}

type WrapsVenueProps = {
  readonly venue: CourseVenue;
};

/** Where it is (the address is the label, and the link) and the group chat. */
export function WrapsVenueAndCommunity(props: WrapsVenueProps) {
  return (
    <WrapsSection className="pt-20 lg:pt-28" cross id="venue" run="left">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <h2 className="wraps-display wraps-h2 wraps-h2--small">{m.venue_title()}</h2>
          <p className="wraps-measure mt-6">{m.venue_body()}</p>
        </div>
        <a
          aria-label={m.design_wraps_open_map({
            address: props.venue.address,
            venue: props.venue.name,
          })}
          className="wraps-tag group block px-7 py-8 sm:px-10 lg:-rotate-1"
          href={googleMapsUrl(props.venue)}
          rel="noopener"
          target="_blank"
        >
          <span className="flex items-center gap-2 font-semibold text-(--wr-plum)">
            <PinIcon className="size-6 text-(--wr-berry)" />
            {props.venue.name}
          </span>
          <span className="wraps-display mt-2 block text-[clamp(3rem,13vw,5.25rem)] text-(--wr-berry)">
            {props.venue.address}
          </span>
          <span className="wraps-display mt-1 block text-[clamp(1.75rem,7vw,2.5rem)] text-(--wr-plum)">
            {props.venue.city}
          </span>
          <span className="wraps-link mt-4 inline-block group-hover:text-(--wr-berry)">
            {m.calendar_map_link()}
          </span>
        </a>
      </div>

      <div className="mt-20 grid gap-x-16 gap-y-12 lg:mt-28 lg:grid-cols-[0.8fr_1fr] lg:items-center">
        <div className="relative mx-auto w-full max-w-md lg:rotate-1">
          <WrapsPhoto
            className="wraps-photo--soft aspect-[1080/1058] rounded-[2rem]"
            eager={false}
            photo={photos.groupCheer}
          />
          <span aria-hidden="true" className="wraps-band wraps-tape wraps-tape--tl" />
          <span
            aria-hidden="true"
            className="wraps-band wraps-band--rose wraps-tape wraps-tape--br"
          />
        </div>
        <div>
          <h2 className="wraps-display wraps-h2 wraps-h2--small">{m.community_title()}</h2>
          <p className="wraps-measure mt-6">{m.community_body()}</p>
          <a
            className="wraps-tab wraps-tab--soft mt-8 text-[1.45rem]"
            href={INSTAGRAM_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <InstagramIcon className="size-6" />
            {m.design_wraps_handle({ handle: INSTAGRAM_HANDLE })}
            <TabHook />
          </a>
        </div>
      </div>
    </WrapsSection>
  );
}

/** Sofie herself, hands wrapped, and one-to-one training on its own tag. */
export function WrapsAbout() {
  return (
    <WrapsSection className="pt-20 pb-20 lg:pt-28 lg:pb-28" cross={false} id="about" run="right">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_0.8fr] lg:items-center">
        <div className="lg:order-2">
          <div className="relative mx-auto w-full max-w-sm lg:-rotate-2">
            <WrapsPhoto
              className="wraps-photo--pebble aspect-[4/5] [&_img]:object-[50%_92%]"
              eager={false}
              photo={photos.sofieWraps}
            />
            <p className="wraps-label wraps-band absolute right-0 -bottom-3 rotate-3 text-[1.4rem] shadow-[0_6px_10px_-5px_rgb(74_19_56/0.45)]">
              {m.design_wraps_signature()}
            </p>
          </div>
        </div>
        <div>
          <h2 className="wraps-display wraps-h2">{m.about_title()}</h2>
          <p className="wraps-measure mt-7">{m.about_body()}</p>
          <p className="mt-4 text-base text-(--wr-muted)">{m.about_placeholder_note()}</p>
        </div>
      </div>

      <div className="wraps-tag mt-16 grid gap-x-12 gap-y-6 px-7 py-9 sm:px-10 lg:mt-24 lg:grid-cols-[1fr_auto] lg:items-center lg:px-14">
        <div>
          <h2 className="wraps-display wraps-h2 wraps-h2--small">{m.pt_title()}</h2>
          <p className="wraps-measure mt-4">{m.pt_body()}</p>
        </div>
        <a className="wraps-tab justify-self-start" href={`mailto:${CONTACT_EMAIL}`}>
          {m.pt_cta()}
          <TabHook />
        </a>
      </div>
    </WrapsSection>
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
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<Faq>;

/** The questions, with the heading printed on the wrap. */
export function WrapsFaq() {
  return (
    <section className="relative scroll-mt-4 bg-(--wr-blush-soft)" id="faq">
      <div className="relative overflow-x-clip py-6">
        <WrapRun hasCross={false} side="right" />
        <div className="wraps-band relative z-10 -ml-[6vw] w-[112vw] -rotate-[1.4deg] py-4 shadow-[0_7px_10px_-6px_rgb(74_19_56/0.35)] lg:py-5">
          <h2 className="wraps-display wraps-h2 mx-auto max-w-6xl px-[calc(6vw+1.5rem)] lg:px-[calc(6vw+2rem)]">
            {m.faq_title()}
          </h2>
        </div>
      </div>
      <WrapsSection className="pt-8 lg:pt-12" cross id={null} run="right">
        <div className="wraps-seamed max-w-3xl">
          {faqs.map((faq) => (
            <details className="wraps-faq" key={faq.question()}>
              <summary>{faq.question()}</summary>
              <p className="wraps-measure pb-6">{faq.answer()}</p>
            </details>
          ))}
        </div>
      </WrapsSection>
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
] as const satisfies ReadonlyArray<Message>;

/** The small print as the care label sewn into the wrap. */
export function WrapsTerms() {
  return (
    <WrapsSection
      className="bg-(--wr-blush-soft) pt-6 pb-24 lg:pb-32"
      cross={false}
      id="terms"
      run="left"
    >
      <div className="wraps-care px-7 pt-12 pb-9 sm:px-10 lg:px-14 lg:pb-12">
        <p className="font-semibold text-(--wr-berry)">{m.design_wraps_small_print()}</p>
        <h2 className="wraps-display wraps-h2 wraps-h2--small mt-1">{m.terms_title()}</h2>
        <ul className="mt-7 grid gap-x-12 gap-y-4 text-base leading-relaxed lg:grid-cols-2">
          {terms.map((term) => (
            <li className="wraps-stitch-mark" key={term()}>
              {term()}
            </li>
          ))}
        </ul>
      </div>
    </WrapsSection>
  );
}

/** Get in touch, in plum, where the wrap ends at its velcro tab. */
export function WrapsContactAndFooter() {
  return (
    <div className="wraps-dark relative -mt-10 rounded-t-[2.5rem] bg-(--wr-plum) text-(--wr-cream) lg:rounded-t-[4rem]">
      <WrapEnd />
      <section
        className="relative z-10 mx-auto max-w-6xl scroll-mt-4 px-6 pt-52 pb-16 sm:px-8 lg:pt-56 lg:pb-24"
        id="contact"
      >
        <h2 className="wraps-display wraps-h2 text-(--wr-cream)">{m.contact_title()}</h2>
        <p className="mt-6 text-xl lg:text-2xl">{m.contact_body()}</p>
        <div className="mt-9 flex flex-wrap gap-x-5 gap-y-5">
          <a
            className="wraps-tab wraps-tab--butter text-[1.3rem] normal-case sm:text-[1.6rem]"
            href={`mailto:${CONTACT_EMAIL}`}
          >
            <MailIcon className="size-6 shrink-0" />
            {CONTACT_EMAIL}
            <TabHook />
          </a>
          <a
            className="wraps-tab wraps-tab--soft text-[1.3rem] sm:text-[1.6rem]"
            href={INSTAGRAM_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <InstagramIcon className="size-6 shrink-0" />
            {m.design_wraps_handle({ handle: INSTAGRAM_HANDLE })}
            <TabHook />
          </a>
        </div>
      </section>

      <footer className="relative z-10 mx-auto max-w-6xl px-6 pb-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 border-t-2 border-dashed border-(--wr-rose)/60 pt-8">
          <div>
            <p className="wraps-display text-[2.5rem] text-(--wr-rose)">{m.app_name()}</p>
            <p className="mt-2 font-semibold">{m.design_wraps_slogan()}</p>
          </div>
          <div className="text-base text-(--wr-cream)/85">
            <p>{m.footer_made_with()}</p>
            <p>{m.placeholder_photos_note()}</p>
            <Link
              className="wraps-link mt-2 inline-flex min-h-11 items-center text-(--wr-cream)"
              to="/designs"
            >
              {m.design_wraps_back()}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
