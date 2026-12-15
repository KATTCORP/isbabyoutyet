import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { ZineCourseCard } from "@/components/designs/zine/zine-course-card";
import { ZineCircle, ZineStar } from "@/components/designs/zine/zine-doodles";
import { ZineHero } from "@/components/designs/zine/zine-hero";
import { ZINE_PAGES, anchorHref } from "@/components/designs/zine/zine-pages";
import {
  ZineAbout,
  ZineBabies,
  ZineBringAndVenue,
  ZineCommunity,
  ZineContact,
  ZineFaq,
  ZineFirstTime,
  ZineFooter,
  ZinePersonalTraining,
  ZineTerms,
  ZineTraining,
} from "@/components/designs/zine/zine-sections";
import { Overprint, SectionHeading } from "@/components/designs/zine/zine-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type ZineViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
  readonly page: number;
};

const navItems = [
  { id: "courses", label: m.nav_courses, page: ZINE_PAGES.courses },
  { id: "training", label: m.nav_training, page: ZINE_PAGES.training },
  { id: "about", label: m.nav_about, page: ZINE_PAGES.about },
  { id: "faq", label: m.nav_faq, page: ZINE_PAGES.faq },
  { id: "contact", label: m.nav_contact, page: ZINE_PAGES.contact },
] as const satisfies ReadonlyArray<NavItem>;

function isOpen(course: PublicCourse) {
  return course.status === "open";
}

/**
 * The "Riso Club Zine" design: the mums' club scrapbook. Light paper, pink
 * and blue riso ink with a little sunny yellow, photos taped in, felt-tip
 * notes, and the courses pinned up as schedule notes.
 *
 * @internal Presentational; the `/designs/zine` route feeds it.
 */
export function ZineView(props: ZineViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  // Courses arrive earliest start first; the ones you can book go on top.
  const pinned = [...props.courses.filter(isOpen), ...props.courses.filter((c) => !isOpen(c))];
  return (
    <div className="zine min-h-dvh overflow-x-clip">
      <ZineHeader />
      <main>
        <ZineHero locale={props.locale} nextCourse={props.courses.find(isOpen) ?? null} />
        <ZineTagline />
        <ZineFirstTime />
        <ZineCourses courses={pinned} locale={props.locale} />
        <ZineTraining />
        <ZineBabies />
        <ZineBringAndVenue venue={venue} />
        <ZineCommunity />
        <ZineAbout />
        <ZinePersonalTraining />
        <ZineFaq />
        <ZineTerms />
        <ZineContact />
      </main>
      <ZineFooter />
    </div>
  );
}

function ZineHeader() {
  return (
    <header className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 sm:pt-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-5">
          <a
            className="font-display text-[1.7rem] leading-none uppercase sm:text-4xl"
            href={anchorHref("top")}
          >
            <Overprint text={m.app_name()} tone="blue" />
          </a>
          <p className="zine-mono hidden text-xs tracking-widest text-(--zine-blue) uppercase md:block">
            {m.design_zine_issue()}
          </p>
        </div>
        <div className="flex items-center gap-1 sm:gap-3">
          <Link
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold whitespace-nowrap underline decoration-(--zine-pink) decoration-2 underline-offset-4 hover:decoration-(--zine-blue)"
            to="/designs"
          >
            {m.design_zine_back()}
          </Link>
          <LocaleSwitcher />
        </div>
      </div>
      <nav aria-label={m.design_zine_contents()} className="mt-2 sm:mt-4">
        <ul className="zine-scatter -mx-4 flex gap-2.5 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {navItems.map((item) => (
            <li className="shrink-0" key={item.id}>
              <a
                className="flex min-h-11 items-center gap-2 border-2 border-(--zine-ink) bg-(--zine-card) px-3 font-display text-lg uppercase hover:bg-(--zine-yellow)"
                href={anchorHref(item.id)}
              >
                <span
                  aria-hidden="true"
                  className="zine-mono text-[0.7rem] font-bold text-(--zine-blue) not-italic"
                >
                  {String(item.page).padStart(2, "0")}
                </span>
                {item.label()}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

const MARQUEE_COPIES = 6;

/** Her reel caption, as a pinked pink ribbon scrolling across the page. */
function ZineTagline() {
  return (
    <div className="py-6">
      <div className="-mx-[5%] -rotate-2">
        <div className="zine-zigzag overflow-hidden bg-(--zine-pink) py-6 sm:py-7">
          <p className="zine-marquee">
            {Array.from({ length: MARQUEE_COPIES }, (_, copy) => (
              <span
                aria-hidden={copy > 0}
                className="flex shrink-0 items-center gap-6 pr-6 font-display text-5xl whitespace-nowrap text-(--zine-ink) uppercase sm:text-7xl"
                key={copy}
              >
                {m.tagline_show_them()}
                <ZineStar className="size-8 text-(--zine-blue) sm:size-11" />
              </span>
            ))}
          </p>
        </div>
      </div>
    </div>
  );
}

function ZineCourses(props: ZineViewProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20" id="courses">
      <SectionHeading page={ZINE_PAGES.courses} title={m.courses_title()}>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed">{m.courses_intro()}</p>
        <p className="absolute top-2 right-0 hidden rotate-6 lg:block">
          <span className="zine-marker relative block px-7 py-4 text-4xl text-(--zine-blue)">
            {m.design_zine_join_us()}
            <ZineCircle className="absolute inset-0 size-full text-(--zine-pink)" />
          </span>
        </p>
      </SectionHeading>
      {props.courses.length === 0 ? (
        <p className="zine-marker mt-10 max-w-xl text-3xl leading-tight text-(--zine-blue)">
          <span className="zine-highlight">{m.courses_empty()}</span>
        </p>
      ) : (
        <ul className="zine-board mt-14 grid items-start gap-x-10 gap-y-14 md:grid-cols-2">
          {props.courses.map((course) => (
            <li
              className="zine-wiggle @container md:[&:last-child:nth-child(odd)]:col-span-2"
              key={course.id}
            >
              <ZineCourseCard course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
