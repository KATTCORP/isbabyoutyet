import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import {
  CourseContents,
  CourseFeature,
  issueNumber,
  mailtoContact,
} from "@/components/designs/editorial/course-feature";
import { ArrowIcon, EditorialPhoto } from "@/components/designs/editorial/editorial-photo";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { lowestPrice, priceLabel } from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { photos } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL, INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const sectionIds = {
  about: "om-sofie",
  babies: "bebisar",
  contact: "kontakt",
  courses: "kurser",
  cover: "omslag",
  faq: "fragor",
  training: "traningen",
} as const satisfies Record<string, string>;

type NavItem = { readonly id: string; readonly label: () => string };

const navItems: ReadonlyArray<NavItem> = [
  { id: sectionIds.courses, label: m.nav_courses },
  { id: sectionIds.training, label: m.nav_training },
  { id: sectionIds.about, label: m.nav_about },
  { id: sectionIds.faq, label: m.nav_faq },
  { id: sectionIds.contact, label: m.nav_contact },
];

type CoverLine = {
  readonly id: string;
  readonly kicker: () => string;
  readonly title: () => string;
};

/** "Also in this issue": the stories inside, teased on the cover. */
const coverLines: ReadonlyArray<CoverLine> = [
  { id: sectionIds.training, kicker: m.nav_training, title: m.design_editorial_pillars_title },
  { id: sectionIds.babies, kicker: m.course_kind_mammatraning, title: m.babies_title },
  { id: sectionIds.about, kicker: m.design_editorial_profile, title: m.about_title },
];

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
  { answer: m.faq_missed_a, question: m.faq_missed_q },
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

/** Page gutters shared by every section, so the 12-column grid lines up. */
const wrap = "mx-auto w-full max-w-[90rem] px-5 sm:px-8 lg:px-12";

/** The cheapest open course, for the cover sticker. */
function cheapestOpenPrice(courses: ReadonlyArray<PublicCourse>) {
  return courses
    .filter((course) => course.status === "open")
    .map((course) => lowestPrice(course))
    .reduce<number | null>(
      (lowest, price) => (price !== null && (lowest === null || price < lowest) ? price : lowest),
      null,
    );
}

/**
 * The `editorial` design: Strong by Sofie as a sports-magazine cover story.
 * @internal Exported for tests; the route renders it with loader data.
 */
export function EditorialView(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <div className="ed bg-(--ink) text-(--bone)">
      <Masthead />
      <main>
        <Cover courses={props.courses} locale={props.locale} />
        <Tagline />
        <Courses courses={props.courses} locale={props.locale} />
        <PhotoBand />
        <Training />
        <Babies />
        <GoodToKnow />
        <About />
        <Faq />
        <Terms />
        <Contact />
      </main>
      <Colophon />
    </div>
  );
}

function Masthead() {
  return (
    <header className="ed-paper">
      <div className="bg-(--ink) text-(--bone)">
        <div className={`${wrap} flex min-h-12 items-center justify-between gap-4`}>
          <p className="ed-caption truncate">{m.design_editorial_issue()}</p>
          <div className="flex items-center gap-2 sm:gap-4">
            <a className="ed-caption ed-link hidden sm:inline" href="/designs">
              {m.design_editorial_back()}
            </a>
            <LocaleSwitcher />
          </div>
        </div>
      </div>
      <div className={wrap}>
        <div className="flex items-end justify-between gap-4 border-b border-(--ink) pt-5 pb-2">
          <p className="ed-label text-[0.7rem] sm:text-xs">{m.hero_kicker()}</p>
          <a className="ed-label ed-link text-[0.7rem] sm:hidden" href="/designs">
            {m.design_editorial_back()}
          </a>
        </div>
        <p className="ed-display py-3 text-center text-[clamp(2.5rem,11.5vw,11.5rem)] leading-[0.85] tracking-[-0.04em] text-(--plum)">
          {m.app_name()}
        </p>
        <nav
          aria-label={m.design_editorial_nav_label()}
          className="ed-nav -mx-5 overflow-x-auto border-y-2 border-(--ink) px-5 sm:mx-0 sm:px-0"
        >
          <ul className="flex min-w-max items-center justify-between gap-6 py-3 sm:justify-center sm:gap-12">
            {navItems.map((item, index) => (
              <li key={item.id}>
                <a
                  className="ed-label group inline-flex items-baseline gap-2 text-sm hover:text-(--plum)"
                  href={`#${item.id}`}
                >
                  <span className="ed-numeral text-base tracking-normal text-(--plum) normal-case">
                    {issueNumber(index)}
                  </span>
                  <span className="group-hover:underline">{item.label()}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Cover(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  const fromPrice = cheapestOpenPrice(props.courses);
  return (
    <section
      aria-labelledby="ed-cover-title"
      className="ed-dark relative isolate overflow-hidden bg-(--ink) text-(--bone)"
      id={sectionIds.cover}
    >
      <img
        alt={photos.kickBag.alt()}
        className="ed-cover-img absolute inset-0 -z-10 size-full object-cover object-[55%_22%]"
        decoding="async"
        fetchPriority="high"
        height={photos.kickBag.height}
        src={photos.kickBag.src}
        width={photos.kickBag.width}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-(--ink) from-15% via-(--ink)/45 via-55% to-(--ink)/5 lg:bg-linear-to-r lg:from-(--ink)/90 lg:from-0% lg:via-(--ink)/35 lg:via-50% lg:to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 -z-10 hidden h-1/2 bg-linear-to-t from-(--ink)/80 to-transparent lg:block"
      />

      {fromPrice === null ? null : (
        <p className="ed-sticker absolute top-6 right-5 flex size-28 rotate-[-12deg] flex-col items-center justify-center rounded-full bg-(--blush) text-center text-(--ink) shadow-2xl sm:top-10 sm:right-10 sm:size-36 lg:right-[8%] lg:size-44">
          <span className="ed-label text-xs sm:text-sm">{m.design_editorial_from()}</span>
          <span className="ed-numeral mt-1 text-[1.7rem] sm:text-4xl lg:text-5xl">
            {priceLabel(fromPrice, props.locale)}
          </span>
        </p>
      )}

      <div
        className={`${wrap} grid min-h-[min(100svh,62rem)] content-end gap-12 pt-[46svh] pb-10 sm:pb-14 lg:grid-cols-12 lg:items-end lg:pt-40`}
      >
        <div className="lg:col-span-8">
          <p className="ed-label ed-rise text-sm text-(--blush)">
            {m.design_editorial_page_title()}
          </p>
          <h1
            className="ed-display ed-rise mt-3 text-[clamp(3.25rem,13.5vw,8.75rem)] [--ed-delay:120ms] lg:text-[clamp(3.25rem,9.5vw,8.75rem)]"
            id="ed-cover-title"
          >
            {m.hero_title()}
          </h1>
          <p className="ed-lede ed-rise mt-6 max-w-xl text-lg text-(--bone)/90 [--ed-delay:240ms] sm:text-xl">
            {m.hero_body()}
          </p>
          <div className="ed-rise mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 [--ed-delay:360ms]">
            <a
              className="group ed-label inline-flex min-h-12 items-center gap-3 bg-(--blush) px-7 text-base text-(--ink) transition-colors hover:bg-(--bone)"
              href={`#${sectionIds.courses}`}
            >
              {m.hero_cta()}
              <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
            </a>
            <a className="ed-serif ed-link text-lg italic" href={`#${sectionIds.training}`}>
              {m.hero_cta_secondary()}
            </a>
          </div>
        </div>

        {/* Cover lines: the courses, teased like the stories inside. */}
        <div className="ed-rise border-t-2 border-(--bone) pt-3 [--ed-delay:480ms] lg:col-span-4 lg:col-start-9">
          <p className="ed-caption text-(--bone)/80">{m.design_editorial_cover_lines()}</p>
          <ul className="mt-1 divide-y divide-(--bone)/20">
            {coverLines.map((line) => (
              <li key={line.id}>
                <a className="group flex items-baseline gap-4 py-2.5" href={`#${line.id}`}>
                  <span aria-hidden="true" className="size-2 flex-none rotate-45 bg-(--blush)" />
                  <span>
                    <span className="ed-label block text-[0.7rem] text-(--bone)/75">
                      {line.kicker()}
                    </span>
                    <span className="ed-serif text-lg italic group-hover:underline">
                      {line.title()}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Tagline() {
  return (
    <section aria-labelledby="ed-tagline" className="ed-paper">
      <div className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-12 lg:py-36`}>
        <h2
          className="ed-shout ed-reveal text-[clamp(3.5rem,13vw,11.5rem)] text-(--plum) lg:col-span-9"
          id="ed-tagline"
        >
          {m.tagline_show_them()}
        </h2>
        <figure className="ed-reveal lg:col-span-6 lg:col-start-7">
          <blockquote>
            <p className="ed-serif text-3xl leading-[1.15] italic sm:text-4xl lg:text-5xl">
              <q>{m.tagline_body()}</q>
            </p>
          </blockquote>
          <figcaption className="ed-caption mt-6 flex items-center gap-3">
            <span aria-hidden="true" className="h-px w-10 bg-current" />
            {m.design_editorial_byline()}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

function Courses(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <section
      aria-labelledby="ed-courses-title"
      className="ed-paper scroll-mt-4 border-t-8 border-(--plum)"
      id={sectionIds.courses}
    >
      <div className={`${wrap} pt-16 sm:pt-24`}>
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="ed-caption text-(--plum)">{m.design_editorial_contents()}</p>
            <h2 className="ed-display mt-3 text-6xl sm:text-7xl lg:text-8xl" id="ed-courses-title">
              {m.courses_title()}
            </h2>
          </div>
          <p className="ed-lede text-lg lg:col-span-4 lg:col-start-9 lg:self-end">
            {m.courses_intro()}
          </p>
        </div>
        <div className="mt-12">
          {props.courses.length === 0 ? (
            <p className="ed-lede border-y border-(--ink) py-8 text-xl">{m.courses_empty()}</p>
          ) : (
            <CourseContents courses={props.courses} locale={props.locale} />
          )}
        </div>
        <div className="divide-y divide-(--ink)/20">
          {props.courses.map((course, index) => (
            <CourseFeature course={course} index={index} key={course.id} locale={props.locale} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PhotoBand() {
  return (
    <figure className="relative h-[60svh] min-h-[22rem] overflow-hidden bg-(--ink)">
      <img
        alt={photos.sparring.alt()}
        className="ed-drift absolute inset-0 size-full object-cover"
        decoding="async"
        height={photos.sparring.height}
        loading="lazy"
        src={photos.sparring.src}
        width={photos.sparring.width}
      />
      <figcaption
        aria-hidden="true"
        className={`${wrap} ed-caption absolute inset-x-0 bottom-4 text-(--bone) [text-shadow:0_1px_8px_var(--ink)]`}
      >
        {photos.sparring.alt()}
      </figcaption>
    </figure>
  );
}

function Training() {
  return (
    <section
      aria-labelledby="ed-training-title"
      className="ed-dark scroll-mt-4 bg-(--plum) text-(--bone)"
      id={sectionIds.training}
    >
      <div className={`${wrap} py-20 sm:py-28 lg:py-36`}>
        <div className="grid gap-10 lg:grid-cols-12">
          <h2
            className="ed-display ed-reveal text-6xl sm:text-8xl lg:col-span-12 lg:text-[10rem]"
            id="ed-training-title"
          >
            {m.training_title()}
          </h2>
          <div className="ed-columns lg:col-span-8 lg:col-start-5">
            <p className="ed-lede ed-dropcap text-lg sm:text-xl">{m.training_body()}</p>
          </div>
        </div>

        <blockquote className="ed-reveal mx-auto mt-20 max-w-5xl border-y border-(--bone)/30 py-12 text-center sm:mt-28">
          <p className="ed-serif text-3xl leading-[1.2] text-(--bone) italic sm:text-4xl lg:text-[3.25rem]">
            <q className="text-(--blush) [&>*]:text-(--bone)">
              <span>{m.training_goal()}</span>
            </q>
          </p>
        </blockquote>

        <h3 className="ed-caption mt-20 text-(--blush) sm:mt-28">
          {m.design_editorial_pillars_title()}
        </h3>
        <ol className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((pillar, index) => (
            <li className="ed-reveal border-t-2 border-(--bone) pt-5" key={pillar.title()}>
              <span aria-hidden="true" className="ed-numeral ed-outline block text-8xl">
                {issueNumber(index)}
              </span>
              <h4 className="ed-label mt-5 text-2xl">{pillar.title()}</h4>
              <p className="mt-2 text-(--bone)/85">{pillar.body()}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Babies() {
  return (
    <section
      aria-labelledby="ed-babies-title"
      className="ed-paper scroll-mt-4"
      id={sectionIds.babies}
    >
      <div className={`${wrap} grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-12 lg:py-36`}>
        <EditorialPhoto
          captionClassName="text-(--ed-ink-soft)"
          className="ed-reveal lg:col-span-5"
          eager={false}
          imageClassName="aspect-[3/4] object-[50%_30%]"
          photo={photos.babyHold}
        />
        <div className="lg:col-span-6 lg:col-start-7">
          <h2 className="ed-display text-6xl sm:text-7xl lg:text-8xl" id="ed-babies-title">
            {m.babies_title()}
          </h2>
          <p className="ed-lede ed-end mt-8 text-xl sm:text-2xl">{m.babies_body()}</p>
          <EditorialPhoto
            captionClassName="text-(--ed-ink-soft)"
            className="mt-12 w-2/3 sm:w-1/2"
            eager={false}
            imageClassName="aspect-[3/2]"
            photo={photos.babyFeet}
          />
        </div>
      </div>
    </section>
  );
}

function GoodToKnow() {
  return (
    <section aria-labelledby="ed-practical-title" className="ed-paper-deep">
      <div className={`${wrap} py-20 sm:py-28`}>
        <h2 className="ed-shout text-6xl text-(--plum) sm:text-8xl" id="ed-practical-title">
          {m.design_editorial_practical()}
        </h2>
        <div className="mt-12 grid gap-12 md:grid-cols-3 md:gap-10">
          <article className="border-t-4 border-(--ink) pt-5">
            <h3 className="ed-display text-4xl">{m.bring_title()}</h3>
            <p className="mt-4">{m.bring_intro()}</p>
            <ol className="mt-6 divide-y divide-(--ink)/20 border-y border-(--ink)/20">
              {bringItems.map((item, index) => (
                <li className="flex items-baseline gap-4 py-3" key={item()}>
                  <span className="ed-numeral text-2xl text-(--plum)">{issueNumber(index)}</span>
                  {item()}
                </li>
              ))}
            </ol>
          </article>
          <article className="border-t-4 border-(--ink) pt-5">
            <h3 className="ed-display text-4xl">{m.venue_title()}</h3>
            <p className="ed-lede mt-4 text-lg">{m.venue_body()}</p>
            <a
              className="ed-serif ed-link mt-3 inline-block text-xl text-(--plum) italic"
              href={googleMapsUrl(MALMO_MUAY_THAI)}
              rel="noopener"
              target="_blank"
            >
              {m.calendar_map_link()}
            </a>
            <EditorialPhoto
              captionClassName="text-(--ed-ink-soft)"
              className="mt-8"
              eager={false}
              imageClassName="aspect-[3/2]"
              photo={photos.glovesDetail}
            />
          </article>
          <article className="border-t-4 border-(--ink) pt-5">
            <h3 className="ed-display text-4xl">{m.community_title()}</h3>
            <p className="ed-lede mt-4 text-lg">{m.community_body()}</p>
            <a
              className="ed-serif ed-link mt-6 inline-block text-2xl text-(--plum) italic"
              href={INSTAGRAM_URL}
              rel="noreferrer"
              target="_blank"
            >
              {m.design_editorial_instagram_handle({ handle: INSTAGRAM_HANDLE })}
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

function About() {
  return (
    <section
      aria-labelledby="ed-about-title"
      className="ed-dark scroll-mt-4 bg-(--ink) text-(--bone)"
      id={sectionIds.about}
    >
      <div className={`${wrap} grid gap-12 py-20 sm:py-28 lg:grid-cols-12 lg:py-36`}>
        <EditorialPhoto
          captionClassName="text-(--bone)/70"
          className="ed-reveal lg:col-span-5"
          eager={false}
          imageClassName="aspect-[4/5] object-[50%_20%]"
          photo={photos.bagWall}
        />
        <div className="lg:col-span-6 lg:col-start-7 lg:pt-16">
          <p className="ed-label text-sm text-(--blush)">{m.design_editorial_profile()}</p>
          <h2 className="ed-display mt-4 text-6xl sm:text-7xl lg:text-8xl" id="ed-about-title">
            {m.about_title()}
          </h2>
          <p className="ed-lede ed-dropcap ed-end mt-10 text-lg sm:text-xl">{m.about_body()}</p>
          <p className="ed-caption mt-6 text-(--bone)/60">{m.about_placeholder_note()}</p>

          {/* Personal training as a sidebar box, like a magazine's info panel. */}
          <aside
            aria-labelledby="ed-pt-title"
            className="mt-16 grid gap-6 border border-(--blush)/60 p-6 sm:grid-cols-[9rem_1fr] sm:p-8"
          >
            <EditorialPhoto
              captionClassName={null}
              className=""
              eager={false}
              imageClassName="aspect-square"
              photo={photos.glovesUp}
            />
            <div>
              <p className="ed-label text-xs text-(--blush)">{m.design_editorial_also()}</p>
              <h2 className="ed-display mt-2 text-4xl" id="ed-pt-title">
                {m.pt_title()}
              </h2>
              <p className="mt-3 text-(--bone)/85">{m.pt_body()}</p>
              <a
                className="group ed-label mt-5 inline-flex min-h-11 items-center gap-3 bg-(--blush) px-6 text-(--ink) transition-colors hover:bg-(--bone)"
                href={mailtoContact()}
              >
                {m.pt_cta()}
                <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section aria-labelledby="ed-faq-title" className="ed-paper scroll-mt-4" id={sectionIds.faq}>
      <div className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-12 lg:py-36`}>
        <div className="lg:col-span-4">
          <h2
            className="ed-display text-6xl sm:text-7xl lg:sticky lg:top-8 xl:text-8xl"
            id="ed-faq-title"
          >
            {m.faq_title()}
          </h2>
        </div>
        <div className="ed-faq border-b border-(--ink) lg:col-span-7 lg:col-start-6">
          {faqs.map((faq) => (
            <details className="group border-t border-(--ink)" key={faq.question()}>
              <summary className="flex items-start gap-4 py-6 sm:gap-6">
                <span
                  aria-hidden="true"
                  className="ed-numeral w-6 flex-none text-3xl text-(--plum)"
                >
                  {m.design_editorial_q()}
                </span>
                <span className="ed-serif flex-1 text-2xl leading-snug font-bold italic sm:text-3xl">
                  {faq.question()}
                </span>
              </summary>
              <div className="flex gap-4 pb-8 sm:gap-6">
                <span
                  aria-hidden="true"
                  className="ed-numeral w-6 flex-none text-3xl text-(--plum)"
                >
                  {m.design_editorial_a()}
                </span>
                <p className="ed-lede text-lg">{faq.answer()}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function Terms() {
  return (
    <section aria-labelledby="ed-terms-title" className="ed-paper-deep">
      <div className={`${wrap} py-16 sm:py-20`}>
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-2 border-(--ink) pb-3">
          <h2 className="ed-display text-4xl sm:text-5xl" id="ed-terms-title">
            {m.terms_title()}
          </h2>
          <p className="ed-caption">{m.design_editorial_fine_print()}</p>
        </div>
        <ol className="mt-8 gap-10 text-sm leading-relaxed sm:columns-2 lg:columns-3">
          {terms.map((term, index) => (
            <li className="mb-5 flex break-inside-avoid gap-3" key={term()}>
              <span className="ed-numeral text-lg text-(--plum)">{issueNumber(index)}</span>
              <span>{term()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section
      aria-labelledby="ed-contact-title"
      className="ed-dark relative scroll-mt-4 overflow-hidden bg-(--ink) text-(--bone)"
      id={sectionIds.contact}
    >
      <img
        alt=""
        className="absolute inset-0 size-full object-cover object-left opacity-70"
        decoding="async"
        height={photos.ring.height}
        loading="lazy"
        src={photos.ring.src}
        width={photos.ring.width}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-(--ink) via-(--ink)/70 to-(--ink)/30 lg:bg-linear-to-l lg:via-(--ink)/60 lg:to-transparent"
      />
      <div className={`${wrap} relative grid py-24 sm:py-32 lg:grid-cols-12 lg:py-44`}>
        <div className="lg:col-span-6 lg:col-start-7">
          <p className="ed-label text-sm text-(--blush)">{m.design_editorial_letters()}</p>
          <h2 className="ed-display mt-4 text-6xl sm:text-7xl xl:text-8xl" id="ed-contact-title">
            {m.contact_title()}
          </h2>
          <p className="ed-lede mt-6 text-xl">{m.contact_body()}</p>
          <dl className="mt-10 divide-y divide-(--bone)/25 border-y border-(--bone)/25">
            <div className="grid gap-1 py-5 sm:grid-cols-[8rem_1fr] sm:items-baseline">
              <dt className="ed-label text-xs text-(--blush)">{m.contact_email_label()}</dt>
              <dd>
                <a
                  className="ed-serif ed-link text-2xl break-all italic sm:text-3xl"
                  href={mailtoContact()}
                >
                  {CONTACT_EMAIL}
                </a>
              </dd>
            </div>
            <div className="grid gap-1 py-5 sm:grid-cols-[8rem_1fr] sm:items-baseline">
              <dt className="ed-label text-xs text-(--blush)">{m.contact_instagram_label()}</dt>
              <dd>
                <a
                  className="ed-serif ed-link text-2xl italic sm:text-3xl"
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

function Colophon() {
  return (
    <footer className="ed-paper">
      <div className={`${wrap} grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-12`}>
        <p className="ed-display text-5xl text-(--plum) sm:col-span-2 lg:col-span-5">
          {m.app_name()}
        </p>
        <div className="ed-caption space-y-1 lg:col-span-3 lg:col-start-7">
          <p className="ed-label text-xs not-italic">{m.design_editorial_colophon()}</p>
          <p>{m.design_editorial_issue()}</p>
          <p>{m.footer_made_with()}</p>
        </div>
        <div className="ed-caption space-y-1 lg:col-span-3">
          <p>{m.placeholder_photos_note()}</p>
          <a className="ed-link" href="/designs">
            {m.design_editorial_back()}
          </a>
        </div>
      </div>
    </footer>
  );
}
