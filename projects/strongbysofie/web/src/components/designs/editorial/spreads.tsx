import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";

import { ArrowIcon, EditorialPhoto } from "@/components/designs/editorial/editorial-photo";
import { issueNumber, mailtoContact, wrap } from "@/components/designs/editorial/layout";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

/** Anchors the masthead, the cover and the spreads link to. */
export const sectionIds = {
  about: "om-sofie",
  babies: "bebisar",
  contact: "kontakt",
  courses: "kurser",
  cover: "omslag",
  faq: "fragor",
  training: "traningen",
} as const satisfies Record<string, string>;

type Pillar = { readonly body: () => string; readonly title: () => string };

const pillars: ReadonlyArray<Pillar> = [
  { body: m.pillar_technique_body, title: m.pillar_technique },
  { body: m.pillar_strength_body, title: m.pillar_strength },
  { body: m.pillar_cardio_body, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, title: m.pillar_mobility },
];

type Faq = { readonly answer: () => string; readonly question: () => string };

const faqs: ReadonlyArray<Faq> = [
  { answer: m.faq_experience_a, question: m.faq_experience_q },
  { answer: m.faq_postpartum_a, question: m.faq_postpartum_q },
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
];

const terms: ReadonlyArray<() => string> = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
];

const bringItems: ReadonlyArray<() => string> = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
];

/**
 * Babies welcome: a full spread. The photo bleeds off the page (two mums on
 * the mat, the baby with a hand on the mitt), its caption runs under the
 * story, and a mum lifting with her toddler at her feet sits in the corner.
 */
export function Babies() {
  return (
    <section
      aria-labelledby="ed-babies-title"
      className="ed-rose relative scroll-mt-4 overflow-hidden"
      id={sectionIds.babies}
    >
      <div className="lg:absolute lg:inset-y-0 lg:left-0 lg:w-1/2">
        <img
          alt={photos.padsAndBaby.alt()}
          className="block aspect-[4/5] w-full object-cover object-[50%_43%] sm:aspect-square lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
          decoding="async"
          height={photos.padsAndBaby.height}
          loading="lazy"
          src={photos.padsAndBaby.src}
          width={photos.padsAndBaby.width}
        />
      </div>
      <div className={`${wrap} grid lg:min-h-[54rem] lg:grid-cols-12 lg:items-center`}>
        <div className="pt-4 pb-16 sm:pb-20 lg:col-span-5 lg:col-start-8 lg:py-28">
          <p className="ed-caption text-(--ed-ink-soft)">
            {m.design_editorial_caption_pads_and_baby()}
          </p>
          <h2
            className="ed-display mt-9 text-[clamp(3.25rem,13.5vw,6rem)] text-(--plum) sm:mt-12 lg:text-[clamp(4rem,6vw,5.75rem)]"
            id="ed-babies-title"
          >
            {m.babies_title()}
          </h2>
          <p className="ed-lede ed-end mt-8 text-xl sm:text-2xl">{m.babies_body()}</p>
          <div className="mt-10 flex items-end justify-between gap-4">
            <a className="group ed-button ed-label mb-2 flex-none" href={`#${sectionIds.courses}`}>
              {m.hero_cta()}
              <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
            </a>
            <EditorialPhoto
              caption={null}
              captionClassName=""
              className="w-28 flex-none sm:w-44"
              frameClassName="ed-arch"
              imageClassName="aspect-[3/4] object-[50%_62%]"
              photo={photos.weightsToddler}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * The one dark spread: her tagline as a giant pull-quote on plum, beside the
 * portrait of Sofie looking over her wrapped fists.
 */
export function Tagline() {
  return (
    <section aria-labelledby="ed-tagline" className="ed-plum">
      <div className={`${wrap} py-24 sm:py-32 lg:py-40`}>
        <h2 className="ed-shout text-[clamp(4.25rem,17.5vw,15rem)] text-(--blush)" id="ed-tagline">
          {m.tagline_show_them()}
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-10 sm:mt-14 lg:grid-cols-12 lg:items-end">
          <EditorialPhoto
            caption={null}
            captionClassName=""
            className="w-[82%] max-w-md lg:col-span-4 lg:w-auto lg:max-w-none"
            frameClassName="rounded-sm"
            imageClassName="aspect-[4/5] object-[50%_57%]"
            photo={photos.sofieWraps}
          />
          <figure className="lg:col-span-7 lg:col-start-6 lg:pb-2">
            <blockquote>
              <p className="ed-serif text-3xl leading-[1.18] italic sm:text-4xl lg:text-5xl">
                <q>{m.tagline_body()}</q>
              </p>
            </blockquote>
            <figcaption className="ed-caption mt-6 flex items-center gap-3 text-base">
              <span aria-hidden="true" className="h-px w-10 bg-(--blush)" />
              {m.design_editorial_byline()}
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

export function Training() {
  return (
    <section aria-labelledby="ed-training-title" className="scroll-mt-4" id={sectionIds.training}>
      <div className={`${wrap} py-20 sm:py-28 lg:py-36`}>
        <div className="grid gap-x-10 gap-y-10 lg:grid-cols-12">
          <h2
            className="ed-display text-[clamp(4rem,17vw,11rem)] text-(--plum) lg:col-span-12"
            id="ed-training-title"
          >
            {m.training_title()}
          </h2>
          <div className="relative pb-16 lg:col-span-5 lg:pb-24">
            <EditorialPhoto
              caption={m.design_editorial_caption_partner_drill}
              captionClassName="pr-[calc(38%+2rem)] text-balance text-(--ed-ink-soft) lg:pr-[calc(38%+3rem)]"
              className="ed-reveal"
              frameClassName="rounded-sm"
              imageClassName="aspect-[4/5] object-[50%_18%]"
              photo={photos.partnerDrill}
            />
            <EditorialPhoto
              caption={null}
              captionClassName=""
              className="absolute right-4 bottom-0 w-[38%] max-w-56 lg:right-8"
              frameClassName="ed-arch border-[6px] border-b-0 border-(--ed-paper)"
              imageClassName="aspect-[3/4] object-[50%_52%]"
              photo={photos.bagHook}
            />
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <p className="ed-lede ed-dropcap text-lg sm:text-xl">{m.training_body()}</p>
            <blockquote className="mt-10 border-l-4 border-(--blush) pl-5 sm:pl-7">
              <p className="ed-serif text-2xl leading-[1.28] text-(--plum) italic sm:text-3xl">
                <q>{m.training_goal()}</q>
              </p>
            </blockquote>
          </div>
        </div>

        {/* The four parts, set like the contents page rather than as cards. */}
        <h3 className="ed-display mt-20 text-4xl sm:mt-28 sm:text-5xl">
          {m.design_editorial_pillars_title()}
        </h3>
        <ol className="mt-8 border-b-2 border-(--plum)">
          {pillars.map((pillar, index) => (
            <li
              className="grid grid-cols-[auto_1fr] items-baseline gap-x-5 gap-y-1 border-t border-(--ed-rule) py-5 first:border-t-2 first:border-(--plum) md:grid-cols-[6rem_17rem_1fr] md:gap-x-8 md:py-6"
              key={pillar.title()}
            >
              <span
                aria-hidden="true"
                className="ed-numeral row-span-2 w-[1.25em] text-5xl text-(--plum) md:row-span-1 md:text-6xl"
              >
                {issueNumber(index)}
              </span>
              <h4 className="ed-serif text-2xl leading-tight font-bold italic sm:text-3xl">
                {pillar.title()}
              </h4>
              <p className="ed-lede col-start-2 text-lg md:col-start-3 md:text-xl">
                {pillar.body()}
              </p>
            </li>
          ))}
        </ol>

        {/* Personal training as a sidebar box, like a magazine's info panel. */}
        <aside
          aria-labelledby="ed-pt-title"
          className="ed-rose mt-16 grid items-center gap-6 rounded-[2rem] p-6 sm:mt-20 sm:grid-cols-[11rem_1fr] sm:gap-10 sm:p-10 lg:ml-auto lg:max-w-4xl"
        >
          <EditorialPhoto
            caption={null}
            captionClassName=""
            className="w-40 sm:w-auto"
            frameClassName="rounded-sm"
            imageClassName="aspect-[4/5] object-top"
            photo={photos.padsMural}
          />
          <div>
            <p className="ed-label text-sm text-(--plum)">{m.design_editorial_also()}</p>
            <h3 className="ed-display mt-2 text-4xl sm:text-5xl" id="ed-pt-title">
              {m.pt_title()}
            </h3>
            <p className="ed-lede mt-4 text-lg">{m.pt_body()}</p>
            <a className="group ed-button ed-button-quiet ed-label mt-6" href={mailtoContact()}>
              {m.pt_cta()}
              <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
            </a>
          </div>
        </aside>
      </div>
    </section>
  );
}

export function GoodToKnow() {
  return (
    <section aria-labelledby="ed-practical-title" className="ed-paper-deep">
      <div className={`${wrap} grid gap-x-10 gap-y-12 py-20 sm:py-28 lg:grid-cols-12`}>
        <h2
          className="ed-display text-6xl text-(--plum) sm:text-7xl lg:col-span-12 xl:text-8xl"
          id="ed-practical-title"
        >
          {m.design_editorial_practical()}
        </h2>
        <article className="lg:col-span-5">
          <h3 className="ed-display text-4xl sm:text-5xl">{m.bring_title()}</h3>
          <p className="ed-lede mt-4 text-lg sm:text-xl">{m.bring_intro()}</p>
          <ol className="mt-6 border-b-2 border-(--plum)">
            {bringItems.map((item, index) => (
              <li
                className="flex items-baseline gap-4 border-t border-(--ed-rule) py-3.5 text-lg first:border-t-2 first:border-(--plum)"
                key={item()}
              >
                <span aria-hidden="true" className="ed-numeral w-[1.4em] text-3xl text-(--plum)">
                  {issueNumber(index)}
                </span>
                {item()}
              </li>
            ))}
          </ol>
        </article>
        <article className="lg:col-span-6 lg:col-start-7">
          <EditorialPhoto
            caption={m.design_editorial_caption_pads_and_toys}
            captionClassName="text-(--ed-ink-soft)"
            className=""
            frameClassName="rounded-sm"
            imageClassName="aspect-[5/4] object-[50%_58%]"
            photo={photos.padsAndToys}
          />
          <h3 className="ed-display mt-8 text-4xl sm:text-5xl">{m.venue_title()}</h3>
          <p className="ed-lede mt-4 text-lg sm:text-xl">{m.venue_body()}</p>
          <a
            className="ed-caption ed-link mt-2 inline-flex min-h-11 items-center text-base text-(--plum)"
            href={googleMapsUrl(MALMO_MUAY_THAI)}
            rel="noopener"
            target="_blank"
          >
            {m.calendar_map_link()}
          </a>
        </article>
      </div>
    </section>
  );
}

/**
 * The Instagram group chat, on a page of blush: the whole group cheering in
 * front of the mural. The photo is near square and people fill it edge to
 * edge, so it runs uncropped and bleeds off the right of the page.
 */
export function Community() {
  return (
    <section
      aria-labelledby="ed-community-title"
      className="overflow-hidden bg-(--blush) text-(--ink)"
    >
      <div className={`${wrap} grid gap-x-10 lg:grid-cols-12 lg:items-center`}>
        <figure className="-mx-5 sm:-mx-8 lg:order-last lg:col-span-7 lg:mx-0 lg:-mr-12 lg:py-16">
          <img
            alt={photos.groupCheer.alt()}
            className="block aspect-[1080/1058] w-full object-cover"
            decoding="async"
            height={photos.groupCheer.height}
            loading="lazy"
            src={photos.groupCheer.src}
            width={photos.groupCheer.width}
          />
          <figcaption className="ed-caption mt-2.5 px-5 sm:px-8 lg:px-0">
            {m.design_editorial_caption_group_cheer()}
          </figcaption>
        </figure>
        <div className="pt-10 pb-16 sm:py-20 lg:col-span-5 lg:py-24">
          <h2 className="ed-display text-5xl sm:text-6xl xl:text-7xl" id="ed-community-title">
            {m.community_title()}
          </h2>
          <p className="ed-lede mt-7 text-xl sm:text-2xl">{m.community_body()}</p>
          <a
            className="ed-serif ed-link mt-8 inline-flex min-h-11 items-center gap-3 text-3xl font-bold italic sm:text-4xl"
            href={INSTAGRAM_URL}
            rel="noreferrer"
            target="_blank"
          >
            {m.design_editorial_instagram_handle({ handle: INSTAGRAM_HANDLE })}
            <ArrowIcon className="size-7" />
          </a>
        </div>
      </div>
    </section>
  );
}

/** The FAQ as an interview: she asks, Sofie answers. */
export function Faq() {
  return (
    <section aria-labelledby="ed-faq-title" className="scroll-mt-4" id={sectionIds.faq}>
      <div className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-12 lg:py-36`}>
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-8">
            <h2
              className="ed-display text-6xl text-(--plum) sm:text-7xl xl:text-8xl"
              id="ed-faq-title"
            >
              {m.faq_title()}
            </h2>
            <p className="ed-caption mt-8 text-base">
              {m.design_editorial_interview({ count: faqs.length })}
            </p>
          </div>
        </div>
        <div className="ed-faq border-b-2 border-(--plum) lg:col-span-7 lg:col-start-6">
          {faqs.map((faq, index) => (
            <details
              className="border-t border-(--ed-rule) first:border-t-2 first:border-(--plum)"
              key={faq.question()}
              open={index === 0}
            >
              <summary className="flex items-start gap-4 py-5">
                <span className="flex-1">
                  <span className="ed-label block text-sm text-(--plum)">
                    {m.design_editorial_q()}
                  </span>
                  <span className="ed-serif mt-1 block text-2xl leading-snug font-bold italic sm:text-3xl">
                    {faq.question()}
                  </span>
                </span>
              </summary>
              <div className="pr-8 pb-7">
                <p className="ed-label text-sm text-(--plum)">{m.design_editorial_a()}</p>
                <p className="ed-lede mt-1 text-lg sm:text-xl">{faq.answer()}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Terms() {
  return (
    <section aria-labelledby="ed-terms-title" className="ed-paper-deep">
      <div className={`${wrap} py-16 sm:py-20`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b-2 border-(--plum) pb-4">
          <h2 className="ed-display text-4xl sm:text-5xl" id="ed-terms-title">
            {m.terms_title()}
          </h2>
          <p className="ed-caption text-base">{m.design_editorial_fine_print()}</p>
        </div>
        <ol className="mt-8 gap-10 text-base leading-relaxed sm:columns-2 lg:columns-3">
          {terms.map((term, index) => (
            <li className="mb-5 flex break-inside-avoid gap-2" key={term()}>
              <span
                aria-hidden="true"
                className="ed-numeral w-[1.5em] flex-none pt-1 text-xl text-(--plum)"
              >
                {issueNumber(index)}
              </span>
              <span>{term()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The letters page: write to Sofie. */
export function Contact() {
  return (
    <section
      aria-labelledby="ed-contact-title"
      className="ed-rose scroll-mt-4"
      id={sectionIds.contact}
    >
      <div
        className={`${wrap} grid gap-x-10 gap-y-10 py-20 sm:py-28 lg:grid-cols-12 lg:items-end lg:py-36`}
      >
        <div className="lg:col-span-7">
          <p className="ed-caption text-base text-(--plum)">{m.design_editorial_letters()}</p>
          <h2
            className="ed-display mt-4 text-[clamp(3.5rem,14.5vw,8.5rem)] text-(--plum)"
            id="ed-contact-title"
          >
            {m.contact_title()}
          </h2>
        </div>
        <div className="lg:col-span-5">
          <p className="ed-lede text-xl sm:text-2xl">{m.contact_body()}</p>
          <dl className="mt-8 border-b-2 border-(--plum)">
            <div className="border-t-2 border-(--plum) py-4">
              <dt className="ed-label text-sm text-(--plum)">{m.contact_email_label()}</dt>
              <dd>
                <a
                  className="ed-serif ed-link inline-flex min-h-11 items-center text-2xl break-all italic sm:text-3xl"
                  href={mailtoContact()}
                >
                  {CONTACT_EMAIL}
                </a>
              </dd>
            </div>
            <div className="border-t border-(--ed-rule) py-4">
              <dt className="ed-label text-sm text-(--plum)">{m.contact_instagram_label()}</dt>
              <dd>
                <a
                  className="ed-serif ed-link inline-flex min-h-11 items-center text-2xl italic sm:text-3xl"
                  href={INSTAGRAM_URL}
                  rel="noreferrer"
                  target="_blank"
                >
                  {m.design_editorial_instagram_handle({ handle: INSTAGRAM_HANDLE })}
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

export function Colophon() {
  return (
    <footer>
      <div className={`${wrap} grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-12 lg:items-end`}>
        <p className="ed-display text-5xl text-(--plum) sm:col-span-2 sm:text-6xl lg:col-span-6">
          {m.app_name()}
        </p>
        <div className="ed-caption space-y-1 lg:col-span-3">
          <p className="ed-label text-sm text-(--plum) not-italic">
            {m.design_editorial_colophon()}
          </p>
          <p>{m.design_editorial_issue()}</p>
          <p>{m.footer_made_with()}</p>
        </div>
        <div className="ed-caption space-y-1 lg:col-span-3">
          <p>{m.photos_note()}</p>
          <a className="ed-link inline-flex min-h-11 items-center" href="/designs">
            {m.design_editorial_back()}
          </a>
        </div>
      </div>
    </footer>
  );
}
