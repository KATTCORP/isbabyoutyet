import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";

import {
  Bunting,
  focusRing,
  Kicker,
  PosterPhoto,
  Ribbon,
  Star,
} from "@/components/designs/poster/poster-ui";
import { ReelVideo } from "@/components/reel-video";
import { courseKindLabel } from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { photos, reels } from "@/lib/photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";

type Message = () => string;

const tickerItems = [
  m.design_poster_babies_welcome,
  () => courseKindLabel("mammatraning"),
  m.design_poster_promise_beginners,
  () => courseKindLabel("tjejtraning"),
  m.hero_kicker,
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
  { answer: m.faq_all_sessions_a, question: m.faq_all_sessions_q },
  { answer: m.faq_missed_a, question: m.faq_missed_q },
  { answer: m.faq_gloves_a, question: m.faq_gloves_q },
  { answer: m.faq_tjej_intensity_a, question: m.faq_tjej_intensity_q },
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

const sectionTitle = "font-display leading-[0.86] uppercase";

/** A ticker tape of what's on the bill, then the tagline on a gold ticket-roll band. */
export function TaglineBand() {
  return (
    <div className="relative z-10">
      <div
        aria-hidden="true"
        className="overflow-hidden bg-(--p-ink) py-2.5 text-(--p-paper) [--p-focus:var(--p-gold)]"
      >
        <div className="poster-marquee">
          {[0, 1].map((copy) => (
            <ul className="flex flex-none items-center" key={copy}>
              {[...tickerItems, ...tickerItems].map((item, index) => (
                <li className="flex items-center" key={`${copy}-${index}`}>
                  <span className="px-6 font-display text-2xl whitespace-nowrap uppercase">
                    {item()}
                  </span>
                  <Star className="size-4 bg-(--p-gold)" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <div className="poster-scallop-b poster-grain bg-(--p-gold) [--edge:var(--p-gold)]">
        <div className="mx-auto grid max-w-6xl items-center gap-x-12 gap-y-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1.25fr_1fr]">
          <div>
            <p
              className={`poster-print -rotate-2 text-[clamp(3rem,13.5vw,6.75rem)] text-balance [--print:var(--p-card)] ${sectionTitle}`}
            >
              {m.tagline_show_them()}
            </p>
            <p className="mt-7 max-w-md text-xl leading-snug font-semibold sm:mt-9 sm:text-2xl">
              {m.tagline_body()}
            </p>
          </div>
          <PosterPhoto
            className="poster-frame mx-auto aspect-[5/7] w-full max-w-[17rem] rotate-2 [--frame-shadow:var(--p-ink)]"
            eager={false}
            imgClassName="object-[50%_64%]"
            lift={1}
            photo={photos.weightsToddler}
            tone="colour"
          />
        </div>
      </div>
    </div>
  );
}

/** The training as a programme of four rounds, one per pillar. */
export function TrainingRounds() {
  return (
    <section
      aria-labelledby="training-title"
      className="relative isolate scroll-mt-16 overflow-hidden py-20 sm:py-28"
      id="training"
    >
      <div aria-hidden="true" className="poster-dots -z-10 [--dot-at:0%_0%]" />
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <Ribbon className="bg-(--p-tomato) text-(--p-card)">
            {m.design_poster_tale_of_the_tape()}
          </Ribbon>
          <h2
            className={`poster-print mt-4 text-[clamp(3.4rem,16vw,7.5rem)] ${sectionTitle}`}
            id="training-title"
          >
            {m.training_title()}
          </h2>
          <p className="poster-copy mt-6">{m.training_body()}</p>
          <p className="poster-copy mt-5 flex gap-3 font-semibold">
            <Star className="mt-1 size-5 bg-(--p-tomato)" />
            {m.training_goal()}
          </p>
          <PosterPhoto
            className="poster-frame mt-10 aspect-[4/3] -rotate-1 [--frame-shadow:var(--p-gold)]"
            eager={false}
            imgClassName="object-[50%_54%]"
            lift={1.15}
            photo={photos.bodyKick}
            tone="sun"
          />
        </div>
        <div className="lg:pt-16">
          <ol className="border-t-[3px] border-(--p-ink)">
            {pillars.map((pillar, index) => (
              <li
                className="grid grid-cols-[4.5rem_1fr] items-center gap-x-4 border-b-2 border-dashed border-(--p-ink)/45 py-4 sm:grid-cols-[6rem_1fr] sm:gap-x-6"
                key={pillar.title()}
              >
                <p className="text-center">
                  <span className="block text-xs font-bold tracking-[0.16em] text-(--p-tomato-deep) uppercase">
                    {m.design_poster_round()}
                  </span>
                  <span className="poster-slab poster-print block text-6xl leading-none text-(--p-tomato) [--print:var(--p-ink)] sm:text-7xl">
                    {index + 1}
                  </span>
                </p>
                <div>
                  <h3 className="font-display text-[2rem] leading-none uppercase sm:text-4xl">
                    {pillar.title()}
                  </h3>
                  <p className="mt-1.5 text-[1.0625rem] leading-snug">{pillar.body()}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Babies welcome, billed as the special guests of the show, and pictured warming up at the tyres. */
export function SpecialGuests() {
  return (
    <section
      aria-labelledby="babies-title"
      className="poster-scallop-t poster-scallop-b poster-grain bg-(--p-blush) [--edge:var(--p-blush)]"
    >
      <div className="relative isolate overflow-hidden py-20 [--rays-x:22%] [--rays-y:50%] [--rays:var(--p-blush-soft)] max-md:[--rays-x:50%] max-md:[--rays-y:14rem] sm:py-24">
        <div aria-hidden="true" className="poster-rays -z-10" />
        <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-12 px-4 sm:px-6 md:grid-cols-[0.8fr_1.2fr]">
          <figure className="relative mx-auto w-full max-w-[19rem] md:max-w-sm">
            <PosterPhoto
              className="poster-frame aspect-[4/5] -rotate-2"
              eager={false}
              imgClassName="object-[50%_34%]"
              lift={1}
              photo={photos.tyreBabies}
              tone="colour"
            />
            <Star className="absolute -top-6 -right-5 size-14 rotate-12 bg-(--p-gold) md:size-16" />
            <figcaption className="poster-slab absolute -right-2 -bottom-5 max-w-[85%] rotate-2 bg-(--p-ink) px-3.5 py-2 text-sm leading-tight text-balance text-(--p-gold) uppercase shadow-[4px_4px_0_var(--p-tomato)] sm:-right-5 sm:text-base">
              {m.design_poster_guests_caption()}
            </figcaption>
          </figure>
          <div>
            <Ribbon className="bg-(--p-ink) text-(--p-gold)">
              {m.design_poster_special_guests()}
            </Ribbon>
            <h2
              className={`poster-print mt-4 text-[clamp(3rem,13vw,6.5rem)] [--print:var(--p-card)] ${sectionTitle}`}
              id="babies-title"
            >
              {m.babies_title()}
            </h2>
            <p className="poster-copy mt-5 font-medium">{m.babies_body()}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Practicalities set like the lower half of a bill: three columns between dashed rules. */
export function FightNightInfo() {
  const column = "flex flex-col py-10 lg:px-9 lg:py-2 lg:first:pl-0 lg:last:pr-0";
  const columnTitle = "mt-3 font-display text-[2.5rem] leading-[0.9] uppercase";

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-24">
      <div className="grid divide-y-2 divide-dashed divide-(--p-ink)/45 lg:grid-cols-3 lg:divide-x-2 lg:divide-y-0">
        <section aria-labelledby="bring-title" className={column}>
          <Kicker className="flex items-center gap-2 text-(--p-tomato-deep)">
            <Star className="size-3 bg-(--p-tomato)" />
            {m.design_poster_corner()}
          </Kicker>
          <h2 className={columnTitle} id="bring-title">
            {m.bring_title()}
          </h2>
          <p className="poster-copy mt-4">{m.bring_intro()}</p>
          <ul className="poster-ticks mt-5 grid gap-3 text-[1.0625rem] font-semibold">
            {bringItems.map((item) => (
              <li key={item()}>{item()}</li>
            ))}
          </ul>
          <PosterPhoto
            className="poster-frame mt-8 mr-3 aspect-[4/3] w-full max-w-sm -rotate-1 [--frame-shadow:var(--p-gold)]"
            eager={false}
            imgClassName="object-[50%_42%]"
            lift={1}
            photo={photos.padsAndToys}
            tone="colour"
          />
        </section>

        <section aria-labelledby="venue-title" className={column}>
          <Kicker className="flex items-center gap-2 text-(--p-tomato-deep)">
            <Star className="size-3 bg-(--p-tomato)" />
            {m.design_poster_arena()}
          </Kicker>
          <h2 className={columnTitle} id="venue-title">
            {m.venue_title()}
          </h2>
          <p className="poster-copy mt-4">{m.venue_body()}</p>
          <a
            className={`mt-6 grid min-h-12 place-items-center self-start rounded-sm border-[3px] border-(--p-ink) bg-(--p-card) px-5 py-2 text-center font-bold shadow-[4px_4px_0_var(--p-gold)] transition-colors hover:bg-(--p-gold) ${focusRing}`}
            href={googleMapsUrl(MALMO_MUAY_THAI)}
            rel="noopener"
            target="_blank"
          >
            {m.calendar_map_link()}
          </a>
          <PosterPhoto
            className="poster-frame mt-8 mr-3 aspect-[4/3] w-full max-w-sm rotate-1 [--frame-shadow:var(--p-blush)]"
            eager={false}
            imgClassName="object-[50%_61%]"
            lift={1.1}
            photo={photos.padsMirror}
            tone="blush"
          />
        </section>

        <section aria-labelledby="community-title" className={column}>
          <Kicker className="flex items-center gap-2 text-(--p-tomato-deep)">
            <Star className="size-3 bg-(--p-tomato)" />
            {m.design_poster_cheer_squad()}
          </Kicker>
          <h2 className={columnTitle} id="community-title">
            {m.community_title()}
          </h2>
          <p className="poster-copy mt-4">{m.community_body()}</p>
          <div className="relative mt-8 mr-3 w-full max-w-[15rem] self-center lg:self-start">
            <div className="poster-phone rotate-2">
              <ReelVideo
                className="aspect-[9/16] w-full rounded-[1.5rem]"
                reel={reels.tjejtraning}
              />
            </div>
            <p className="poster-slab absolute top-10 -left-4 -rotate-6 bg-(--p-gold) px-2.5 py-1 text-xs tracking-[0.1em] uppercase shadow-[3px_3px_0_var(--p-ink)]">
              {courseKindLabel("tjejtraning")}
            </p>
          </div>
          <a
            className={`group mt-7 block self-start py-1 ${focusRing}`}
            href={INSTAGRAM_URL}
            rel="noreferrer"
            target="_blank"
          >
            <span className="block text-xs font-bold tracking-[0.16em] text-(--p-muted) uppercase">
              {m.contact_instagram_label()}
            </span>
            <span className="poster-handle block font-display text-4xl leading-none break-all text-(--p-tomato-deep) uppercase group-hover:underline">
              {INSTAGRAM_HANDLE}
            </span>
          </a>
        </section>
      </div>
    </div>
  );
}

/** Sofie, introduced from the red corner. */
export function RedCorner() {
  return (
    <section
      aria-labelledby="about-title"
      className="poster-grain relative isolate scroll-mt-16 overflow-hidden bg-(--p-paper-2) py-20 sm:py-28"
      id="about"
    >
      <div
        aria-hidden="true"
        className="poster-dots -z-10 [--dot-at:0%_0%] [--dot:var(--p-tomato)]"
      />
      <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-12 px-4 sm:px-6 md:grid-cols-[0.85fr_1.15fr]">
        <div className="relative mx-auto w-full max-w-[17rem] md:max-w-sm">
          <PosterPhoto
            className="poster-frame aspect-[4/5] -rotate-2"
            eager={false}
            imgClassName="object-[50%_79%]"
            lift={1}
            photo={photos.sofieWraps}
            tone="colour"
          />
          <Star className="absolute -top-7 -right-5 size-16 rotate-12 bg-(--p-gold)" />
          <Ribbon className="absolute -bottom-4 -left-3 -rotate-3 bg-(--p-tomato) text-(--p-card) shadow-[3px_3px_0_var(--p-ink)]">
            {m.design_poster_red_corner()}
          </Ribbon>
        </div>
        <div>
          <h2
            className={`poster-print text-[clamp(3rem,13vw,6.5rem)] ${sectionTitle}`}
            id="about-title"
          >
            {m.about_title()}
          </h2>
          <p className="poster-copy mt-6">{m.about_body()}</p>
          <p className="mt-4 text-[0.9375rem] text-(--p-muted) italic">
            {m.about_placeholder_note()}
          </p>
        </div>
      </div>
    </section>
  );
}

/** Personal training as its own ticket: one on one. */
export function OneOnOne() {
  return (
    <section aria-labelledby="pt-title" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
      <div className="poster-ticket grid [--ticket-shadow:var(--p-ink)] md:grid-cols-[1fr_19rem]">
        <div className="poster-ticket-body poster-grain grid items-center gap-x-10 gap-y-7 bg-(--p-gold) px-5 pt-7 pb-10 sm:grid-cols-[1fr_11rem] sm:p-10">
          <div>
            <Kicker className="flex items-center gap-2">
              <Star className="size-3 bg-(--p-ink)" />
              {m.design_poster_one_on_one()}
            </Kicker>
            <h2 className={`mt-3 text-[clamp(2.75rem,11vw,5rem)] ${sectionTitle}`} id="pt-title">
              {m.pt_title()}
            </h2>
            <p className="poster-copy mt-4 font-medium">{m.pt_body()}</p>
          </div>
          <PosterPhoto
            className="poster-frame aspect-[4/5] w-44 rotate-3 [--frame-shadow:var(--p-ink)] max-sm:ml-2"
            eager={false}
            imgClassName="object-[60%_30%]"
            lift={1.3}
            photo={photos.padsMural}
            tone="sun"
          />
        </div>
        <div className="poster-stub grid place-items-center bg-(--p-card) px-5 py-8 sm:p-8">
          <a
            className={`grid min-h-14 w-full -skew-x-6 place-items-center rounded-sm bg-(--p-ink) px-6 py-2 text-(--p-gold) shadow-[5px_5px_0_var(--p-tomato)] transition-transform hover:-translate-y-0.5 ${focusRing}`}
            href={`mailto:${CONTACT_EMAIL}`}
          >
            <span className="block skew-x-6 font-display text-[2rem] leading-none uppercase">
              {m.pt_cta()}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}

/** The FAQ as the press conference before the show. */
export function PressConference() {
  return (
    <section
      aria-labelledby="faq-title"
      className="mx-auto grid max-w-6xl scroll-mt-16 gap-x-16 gap-y-10 px-4 pt-4 pb-20 sm:px-6 sm:pb-28 lg:grid-cols-[0.8fr_1.2fr]"
      id="faq"
    >
      <div className="lg:sticky lg:top-24 lg:self-start">
        <Ribbon className="bg-(--p-ink) text-(--p-gold)">
          {m.design_poster_press_conference()}
        </Ribbon>
        <h2
          className={`poster-print mt-4 text-[clamp(3.2rem,14vw,6.5rem)] ${sectionTitle}`}
          id="faq-title"
        >
          {m.faq_title()}
        </h2>
      </div>
      <div className="border-t-[3px] border-(--p-ink)">
        {faqs.map((faq) => (
          <details
            className="poster-faq border-b-2 border-dashed border-(--p-ink)/45"
            key={faq.question()}
          >
            <summary
              className={`flex items-center justify-between gap-4 py-4 font-display text-[1.6rem] leading-[1.05] sm:text-[1.9rem] ${focusRing}`}
            >
              {faq.question()}
            </summary>
            <p className="poster-copy pr-4 pb-6">{faq.answer()}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Booking terms, set like the small print at the foot of a bill (but readable). */
export function FinePrint() {
  return (
    <section
      aria-labelledby="terms-title"
      className="poster-grain border-y-[3px] border-double border-(--p-ink) bg-(--p-paper-2)"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <Kicker className="flex items-center gap-2 text-(--p-tomato-deep)">
          <Star className="size-3 bg-(--p-tomato)" />
          {m.design_poster_fine_print()}
        </Kicker>
        <h2 className={`mt-2 text-4xl sm:text-5xl ${sectionTitle}`} id="terms-title">
          {m.terms_title()}
        </h2>
        <ol className="poster-terms mt-7 gap-x-12 text-base leading-relaxed md:columns-2">
          {terms.map((term) => (
            <li className="mb-4 flex break-inside-avoid gap-3" key={term()}>
              <span>{term()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Contact as the box office, under its striped awning. */
export function BoxOffice() {
  const windowLabel = "block text-xs font-bold tracking-[0.16em] text-(--p-muted) uppercase";
  const windowCard = `group block rounded-sm border-[3px] border-(--p-ink) bg-(--p-card) px-5 py-5 shadow-[6px_6px_0_var(--p-gold)] transition-colors hover:bg-(--p-gold) hover:shadow-[6px_6px_0_var(--p-tomato)] sm:px-7 sm:py-6 ${focusRing}`;

  return (
    <section
      aria-labelledby="contact-title"
      className="relative isolate scroll-mt-16 overflow-hidden pb-24 [--rays-y:100%] sm:pb-32"
      id="contact"
    >
      <div aria-hidden="true" className="poster-rays -z-10" />
      <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-24">
        <div className="mx-auto max-w-4xl">
          <div aria-hidden="true" className="poster-awning" />
          <div className="mx-3 border-x-[3px] border-b-[3px] border-(--p-ink) bg-(--p-paper) px-4 pt-8 pb-8 sm:mx-6 sm:px-10 sm:pt-10 sm:pb-12">
            <p className="text-center">
              <span className="poster-slab inline-block bg-(--p-ink) px-4 py-1.5 text-sm text-(--p-gold) uppercase sm:text-base">
                {m.design_poster_box_office()}
              </span>
            </p>
            <h2
              className={`poster-print mt-5 text-center text-[clamp(2.9rem,12.5vw,6rem)] text-balance ${sectionTitle}`}
              id="contact-title"
            >
              {m.contact_title()}
            </h2>
            <p className="mt-4 text-center text-lg sm:text-xl">{m.contact_body()}</p>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <a className={windowCard} href={`mailto:${CONTACT_EMAIL}`}>
                <span className={windowLabel}>{m.contact_email_label()}</span>
                <span className="mt-1 block font-display text-[clamp(1.5rem,6.6vw,2.1rem)] leading-tight break-all group-hover:underline">
                  {CONTACT_EMAIL}
                </span>
              </a>
              <a className={windowCard} href={INSTAGRAM_URL} rel="noreferrer" target="_blank">
                <span className={windowLabel}>{m.contact_instagram_label()}</span>
                <span className="poster-handle mt-1 block font-display text-[clamp(1.5rem,6.6vw,2.1rem)] leading-tight break-all group-hover:underline">
                  {INSTAGRAM_HANDLE}
                </span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Footer: the wordmark sign-off and whose photos these are, on the one dark band. */
export function PosterFooter() {
  return (
    <footer className="relative bg-(--p-ink) text-(--p-paper) [--p-focus:var(--p-gold)]">
      <Bunting className="absolute inset-x-0 top-0 h-10 w-full [--p-ink:var(--p-card)]" />
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-20 pb-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="poster-print font-display text-5xl leading-none uppercase">
            {m.app_name()}
          </p>
          <p className="mt-3 text-lg">{m.footer_made_with()}</p>
        </div>
        <div className="text-[0.9375rem] text-(--p-paper)/85 sm:text-right">
          <p>{m.placeholder_photos_note()}</p>
          <a
            className={`mt-1 inline-block py-3 underline underline-offset-4 hover:text-(--p-gold) ${focusRing}`}
            href="/designs"
          >
            {m.designs_title()}
          </a>
        </div>
      </div>
    </footer>
  );
}
