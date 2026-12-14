import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";

import { focusRing, Kicker, PosterPhoto } from "@/components/designs/poster/poster-ui";
import { courseKindLabel } from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

type Message = () => string;

const tickerItems = [
  m.tagline_show_them,
  () => courseKindLabel("mammatraning"),
  m.hero_kicker,
  () => courseKindLabel("tjejtraning"),
] as const satisfies ReadonlyArray<Message>;

const pillars = [
  { body: m.pillar_technique_body, title: m.pillar_technique },
  { body: m.pillar_strength_body, title: m.pillar_strength },
  { body: m.pillar_cardio_body, title: m.pillar_cardio },
  { body: m.pillar_mobility_body, title: m.pillar_mobility },
] as const satisfies ReadonlyArray<{ body: Message; title: Message }>;

const bringItems = [
  m.bring_water,
  m.bring_blanket,
  m.bring_toy,
  m.bring_gloves,
] as const satisfies ReadonlyArray<Message>;

const faqs = [
  { answer: m.faq_experience_a, question: m.faq_experience_q },
  { answer: m.faq_postpartum_a, question: m.faq_postpartum_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_receipt_a, question: m.faq_receipt_q },
] as const satisfies ReadonlyArray<{ answer: Message; question: Message }>;

const terms = [
  m.terms_binding,
  m.terms_makeup,
  m.terms_notice,
  m.terms_cancelled_session,
  m.terms_cancelled_round,
  m.terms_risk,
] as const satisfies ReadonlyArray<Message>;

const sectionTitle = "font-display leading-[0.85] uppercase";

/** The tagline as a slanted banner, then a ticker tape of what's on the bill. */
export function TaglineBand() {
  return (
    <div className="relative z-10">
      <div className="-mx-4 -rotate-2 bg-(--p-red) px-8 py-6 shadow-[0_10px_0_var(--p-ink-2)] sm:py-8">
        <div className="mx-auto max-w-6xl sm:flex sm:items-end sm:gap-8">
          <p className="font-display text-[clamp(2.8rem,12vw,6.5rem)] leading-[0.85] text-(--p-bone) uppercase">
            <span className="poster-print-ink">{m.tagline_show_them()}</span>
          </p>
          <p className="mt-3 max-w-md text-lg font-semibold text-(--p-bone) sm:mt-0 sm:pb-2">
            {m.tagline_body()}
          </p>
        </div>
      </div>
      <div aria-hidden="true" className="mt-8 overflow-hidden bg-(--p-gold) py-3 text-(--p-ink)">
        <div className="poster-marquee">
          {[0, 1].map((copy) => (
            <ul className="flex flex-none items-center" key={copy}>
              {[...tickerItems, ...tickerItems].map((item, index) => (
                <li className="flex items-center" key={`${copy}-${index}`}>
                  <span className="px-6 font-display text-2xl whitespace-nowrap uppercase">
                    {item()}
                  </span>
                  <span className="poster-star inline-block size-4 bg-(--p-red) poster-star-still" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The training as a tale of the tape: four rounds, one per pillar. */
export function TrainingRounds() {
  return (
    <section
      aria-labelledby="training-title"
      className="relative isolate scroll-mt-28 overflow-hidden bg-(--p-paper) py-20 text-(--p-ink) sm:py-28"
      id="training"
    >
      <div
        aria-hidden="true"
        className="poster-halftone -z-10 [--dot-at:0%_0%] [--dot-opacity:0.25] [--dot:var(--p-ink)]"
      />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div>
          <Kicker className="text-(--p-red-deep)">{m.design_poster_tale_of_the_tape()}</Kicker>
          <h2
            className={`mt-3 text-[clamp(3.2rem,15vw,7.5rem)] ${sectionTitle}`}
            id="training-title"
          >
            {m.training_title()}
          </h2>
          <p className="mt-6 text-lg">{m.training_body()}</p>
          <p className="mt-4 border-l-8 border-(--p-red) pl-4 text-lg font-semibold">
            {m.training_goal()}
          </p>
          <PosterPhoto
            className="mt-10 aspect-video -rotate-1 border-8 border-(--p-ink) shadow-[10px_10px_0_var(--p-gold)]"
            eager={false}
            photo={photos.padKick}
            tone="blush"
          />
        </div>
        <ol className="grid content-start gap-5">
          {pillars.map((pillar, index) => (
            <li
              className="poster-round grid grid-cols-[auto_1fr] border-4 border-(--p-ink) bg-(--p-bone) shadow-[6px_6px_0_var(--p-ink)]"
              key={pillar.title()}
            >
              <p className="grid w-20 place-items-center bg-(--p-ink) px-2 py-4 text-center text-(--p-gold) sm:w-28">
                <span className="poster-slab text-[0.65rem] leading-tight uppercase sm:text-xs">
                  {m.design_poster_round({ number: index + 1 })}
                </span>
              </p>
              <div className="p-4 sm:p-5">
                <h3 className="font-display text-3xl uppercase sm:text-4xl">{pillar.title()}</h3>
                <p className="mt-1">{pillar.body()}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Babies welcome, billed as the special guests of the night. */
export function SpecialGuests() {
  return (
    <section
      aria-labelledby="babies-title"
      className="relative isolate overflow-hidden bg-(--p-blush) py-20 text-(--p-ink) sm:py-24"
    >
      <div
        aria-hidden="true"
        className="poster-halftone -z-10 [--dot-at:100%_100%] [--dot-opacity:0.35] [--dot:var(--p-red)]"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 md:grid-cols-[0.9fr_1.1fr]">
        <div className="relative mx-auto w-full max-w-sm">
          <PosterPhoto
            className="aspect-square rounded-full border-8 border-(--p-ink) shadow-[0_0_0_8px_var(--p-gold)]"
            eager={false}
            photo={photos.babyHold}
            tone="gold"
          />
        </div>
        <div>
          <Kicker className="inline-block bg-(--p-ink) px-3 py-1 text-(--p-blush)">
            {m.design_poster_special_guests()}
          </Kicker>
          <h2 className={`mt-4 text-[clamp(2.8rem,11vw,6rem)] ${sectionTitle}`} id="babies-title">
            {m.babies_title()}
          </h2>
          <p className="mt-5 max-w-xl text-lg font-medium">{m.babies_body()}</p>
        </div>
      </div>
    </section>
  );
}

/** Practicalities as three corner cards: what to bring, the venue, the group chat. */
export function FightNightInfo() {
  const card =
    "relative flex flex-col border-2 border-(--p-bone)/20 bg-(--p-ink-2) p-6 pt-9 sm:p-8 sm:pt-10";
  const cardTitle = "mt-2 font-display text-4xl uppercase leading-[0.9]";

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-3">
      <section aria-labelledby="bring-title" className={card}>
        <div aria-hidden="true" className="poster-stripes absolute inset-x-0 top-0 h-3" />
        <Kicker className="text-(--p-gold)">{m.design_poster_corner()}</Kicker>
        <h2 className={cardTitle} id="bring-title">
          {m.bring_title()}
        </h2>
        <p className="mt-4 text-(--p-bone)/90">{m.bring_intro()}</p>
        <ul className="poster-tick mt-5 grid gap-3">
          {bringItems.map((item) => (
            <li className="flex gap-3 font-semibold" key={item()}>
              {item()}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="venue-title" className={card}>
        <div
          aria-hidden="true"
          className="poster-stripes absolute inset-x-0 top-0 h-3 [--stripe-a:var(--p-blush)] [--stripe-b:var(--p-ink)]"
        />
        <Kicker className="text-(--p-blush)">{m.design_poster_arena()}</Kicker>
        <h2 className={cardTitle} id="venue-title">
          {m.venue_title()}
        </h2>
        <p className="mt-4 text-(--p-bone)/90">{m.venue_body()}</p>
        <a
          className={`mt-3 self-start font-semibold text-(--p-blush) underline decoration-2 underline-offset-4 hover:text-(--p-bone) ${focusRing}`}
          href={googleMapsUrl(MALMO_MUAY_THAI)}
          rel="noopener"
          target="_blank"
        >
          {m.calendar_map_link()}
        </a>
        <PosterPhoto
          className="mt-6 aspect-[3/2] border-4 border-(--p-paper)"
          eager={false}
          photo={photos.ring}
          tone="red"
        />
      </section>

      <section aria-labelledby="community-title" className={card}>
        <div
          aria-hidden="true"
          className="poster-stripes absolute inset-x-0 top-0 h-3 [--stripe-a:var(--p-gold)] [--stripe-b:var(--p-ink)]"
        />
        <Kicker className="text-(--p-gold)">{m.design_poster_cheer_squad()}</Kicker>
        <h2 className={cardTitle} id="community-title">
          {m.community_title()}
        </h2>
        <p className="mt-4 text-(--p-bone)/90">{m.community_body()}</p>
        <a
          className={`group mt-auto inline-flex flex-col pt-8 ${focusRing}`}
          href={INSTAGRAM_URL}
          rel="noreferrer"
          target="_blank"
        >
          <span className="text-xs font-semibold tracking-[0.2em] text-(--p-bone)/75 uppercase">
            {m.contact_instagram_label()}
          </span>
          <span className="poster-handle font-display text-3xl break-all text-(--p-blush) uppercase group-hover:underline">
            {INSTAGRAM_HANDLE}
          </span>
        </a>
      </section>
    </div>
  );
}

/** Sofie as the fighter in the red corner. */
export function RedCorner() {
  return (
    <section
      aria-labelledby="about-title"
      className="relative isolate scroll-mt-28 overflow-hidden bg-(--p-red-deep) py-20 sm:py-28"
      id="about"
    >
      <div
        aria-hidden="true"
        className="poster-stripes absolute inset-y-0 right-0 -z-10 hidden w-24 opacity-60 [--stripe-a:var(--p-red)] [--stripe-b:transparent] md:block"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 md:grid-cols-[1fr_1.2fr]">
        <PosterPhoto
          className="mx-auto aspect-[4/5] w-full max-w-sm -rotate-2 border-[10px] border-(--p-paper) shadow-[12px_12px_0_var(--p-ink)]"
          eager={false}
          photo={photos.glovesUp}
          tone="gold"
        />
        <div>
          <Kicker className="text-(--p-gold)">{m.design_poster_red_corner()}</Kicker>
          <h2
            className={`mt-3 text-[clamp(3rem,13vw,7rem)] text-(--p-bone) ${sectionTitle}`}
            id="about-title"
          >
            <span className="poster-print-ink">{m.about_title()}</span>
          </h2>
          <p className="mt-6 text-lg text-(--p-bone)">{m.about_body()}</p>
          <p className="mt-4 text-sm text-(--p-bone)/80 italic">{m.about_placeholder_note()}</p>
        </div>
      </div>
    </section>
  );
}

/** Personal training as a one-on-one bout. */
export function OneOnOne() {
  return (
    <section aria-labelledby="pt-title" className="bg-(--p-gold) py-14 text-(--p-ink) sm:py-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <Kicker className="text-(--p-red-deep)">{m.design_poster_one_on_one()}</Kicker>
          <h2 className={`mt-2 text-[clamp(2.6rem,10vw,5rem)] ${sectionTitle}`} id="pt-title">
            {m.pt_title()}
          </h2>
          <p className="mt-3 text-lg font-medium">{m.pt_body()}</p>
        </div>
        <a
          className={`inline-block flex-none -skew-x-12 self-start bg-(--p-ink) px-8 py-4 text-(--p-gold) shadow-[6px_6px_0_var(--p-red)] transition-transform hover:-translate-y-0.5 md:self-center ${focusRing}`}
          href={`mailto:${CONTACT_EMAIL}`}
        >
          <span className="block skew-x-12 font-display text-3xl uppercase">{m.pt_cta()}</span>
        </a>
      </div>
    </section>
  );
}

/** The FAQ as the pre-fight press conference. */
export function PressConference() {
  return (
    <section
      aria-labelledby="faq-title"
      className="mx-auto max-w-4xl scroll-mt-28 px-4 py-20 sm:px-6 sm:py-28"
      id="faq"
    >
      <Kicker className="text-(--p-blush)">{m.design_poster_press_conference()}</Kicker>
      <h2 className={`mt-3 text-[clamp(3rem,13vw,6.5rem)] ${sectionTitle}`} id="faq-title">
        <span className="poster-print-red">{m.faq_title()}</span>
      </h2>
      <div className="mt-10 border-t-4 border-(--p-gold)">
        {faqs.map((faq) => (
          <details
            className="poster-faq border-b-2 border-dashed border-(--p-bone)/25"
            key={faq.question()}
          >
            <summary
              className={`flex items-center justify-between gap-4 py-5 font-display text-2xl uppercase sm:text-3xl ${focusRing}`}
            >
              {faq.question()}
            </summary>
            <p className="pb-6 text-lg text-(--p-bone)/90">{faq.answer()}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Booking terms, set like the small print at the foot of a bill. */
export function FinePrint() {
  return (
    <section
      aria-labelledby="terms-title"
      className="border-y-2 border-(--p-bone)/15 bg-(--p-ink-2)"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <Kicker className="text-(--p-gold)">{m.design_poster_fine_print()}</Kicker>
        <h2 className={`mt-2 text-4xl ${sectionTitle}`} id="terms-title">
          {m.terms_title()}
        </h2>
        <ol className="mt-6 list-inside list-decimal gap-x-10 text-sm leading-relaxed text-(--p-bone)/80 marker:font-bold marker:text-(--p-gold) md:columns-2">
          {terms.map((term) => (
            <li className="mb-3 break-inside-avoid" key={term()}>
              {term()}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Contact as the box office. */
export function BoxOffice() {
  const linkLabel = "block text-xs font-semibold tracking-[0.2em] text-(--p-bone)/75 uppercase";
  const linkCard = `group block border-2 border-(--p-bone)/25 p-5 transition-colors hover:border-(--p-gold) ${focusRing}`;

  return (
    <section
      aria-labelledby="contact-title"
      className="relative isolate scroll-mt-28 overflow-hidden py-20 sm:py-28"
      id="contact"
    >
      <div aria-hidden="true" className="poster-rays -z-10 [--rays-top:100%]" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Kicker className="text-(--p-gold)">{m.design_poster_box_office()}</Kicker>
        <h2 className={`mt-3 text-[clamp(3rem,14vw,8rem)] ${sectionTitle}`} id="contact-title">
          <span className="poster-print-red">{m.contact_title()}</span>
        </h2>
        <p className="mt-5 text-xl">{m.contact_body()}</p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <a className={linkCard} href={`mailto:${CONTACT_EMAIL}`}>
            <span className={linkLabel}>{m.contact_email_label()}</span>
            <span className="mt-1 block font-display text-[clamp(1.6rem,7vw,2.75rem)] break-all text-(--p-gold) group-hover:underline">
              {CONTACT_EMAIL}
            </span>
          </a>
          <a className={linkCard} href={INSTAGRAM_URL} rel="noreferrer" target="_blank">
            <span className={linkLabel}>{m.contact_instagram_label()}</span>
            <span className="poster-handle mt-1 block font-display text-[clamp(1.6rem,7vw,2.75rem)] break-all text-(--p-blush) group-hover:underline">
              {INSTAGRAM_HANDLE}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}

/** Footer: the wordmark sign-off and the photo disclaimer. */
export function PosterFooter() {
  return (
    <footer className="relative">
      <div aria-hidden="true" className="poster-stripes h-3" />
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="font-display text-4xl uppercase">
            <span className="poster-print-red">{m.app_name()}</span>
          </p>
          <p className="mt-2 text-(--p-bone)/85">{m.footer_made_with()}</p>
        </div>
        <div className="text-sm text-(--p-bone)/70 sm:text-right">
          <p>{m.placeholder_photos_note()}</p>
          <a
            className={`mt-1 inline-block underline underline-offset-4 hover:text-(--p-bone) ${focusRing}`}
            href="/designs"
          >
            {m.designs_title()}
          </a>
        </div>
      </div>
    </footer>
  );
}
