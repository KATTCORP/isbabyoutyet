import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { NestCourse } from "@/components/designs/nest/nest-course-card";
import { coursesInBookingOrder } from "@/components/designs/nest/nest-courses";
import { NestFirstTime } from "@/components/designs/nest/nest-first-time";
import { NestHero, NestTagline } from "@/components/designs/nest/nest-hero";
import {
  NestAbout,
  NestCommunity,
  NestContact,
  NestFaq,
  NestFooter,
  NestTerms,
  NestTraining,
} from "@/components/designs/nest/nest-sections";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
  { id: "first-time", label: m.design_nest_nav_first_time },
  { id: "courses", label: m.nav_courses },
  { id: "training", label: m.nav_training },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

function anchorHref(id: string) {
  return `#${id}`;
}

/**
 * "The Mothers' Circle": the calm, practical page for a new mum, with
 * presence. A deep green first screen with one giant photo disc, then her
 * own questions set big and answered by Sofie in order, then the courses
 * laid open. Sage, oat and peach; one round sans; circles as the only
 * ornament, at a scale you remember.
 *
 * @internal Presentational; the `/designs/nest` route feeds it.
 */
export function NestView(props: NestViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="nest min-h-dvh overflow-x-clip">
      <NestHeader />
      <main>
        <NestHero courses={props.courses} locale={props.locale} />
        <NestTagline />
        <NestFirstTime courses={props.courses} locale={props.locale} venue={venue} />
        <NestCourses courses={props.courses} locale={props.locale} />
        <NestTraining />
        <NestCommunity />
        <NestAbout />
        <NestFaq />
        <NestTerms />
        <NestContact venue={venue} />
      </main>
      <NestFooter />
    </div>
  );
}

/** Three friends on a ring: the wordmark's little circle of mums. */
function CircleMark() {
  return (
    <svg aria-hidden="true" className="size-9 shrink-0" fill="none" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="13" stroke="var(--nest-eucalyptus)" strokeWidth="2" />
      <circle cx="20" cy="7" fill="var(--nest-cream)" r="5.5" />
      <circle cx="31.3" cy="26.5" fill="var(--nest-peach)" r="5.5" />
      <circle cx="8.7" cy="26.5" fill="var(--nest-sage-deep)" r="5.5" />
    </svg>
  );
}

function NestHeader() {
  return (
    <header className="nest-header nest-dark">
      <div className="nest-bar">
        <a className="flex min-h-11 items-center gap-2.5 pr-2" href={anchorHref("top")}>
          <CircleMark />
          <span className="text-xl font-extrabold tracking-tight">{m.app_name()}</span>
        </a>
        <div className="nest-bar__end flex items-center gap-1">
          <a
            className="inline-flex min-h-11 items-center rounded-full bg-(--nest-peach) px-4 text-base font-bold text-(--nest-ink) hover:bg-(--nest-cream) lg:hidden"
            href={anchorHref("courses")}
          >
            {m.nav_courses()}
          </a>
          <LocaleSwitcher />
        </div>
      </div>
      <nav aria-label={m.design_nest_nav_label()} className="nest-nav">
        <ul>
          {navItems.map((item) => (
            <li className={item.id === "courses" ? "nest-nav__courses" : undefined} key={item.id}>
              <a href={anchorHref(item.id)}>{item.label()}</a>
            </li>
          ))}
          <li>
            <Link className="opacity-80" to="/designs">
              {m.design_nest_back()}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}

function NestCourses(props: NestViewProps) {
  const courses = coursesInBookingOrder(props.courses);
  return (
    <section className="bg-(--nest-sage) [--nest-underline:var(--nest-forest-deep)]" id="courses">
      <div className="mx-auto max-w-[82rem] px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <h2 className="nest-display nest-h2">{m.courses_title()}</h2>
        <p className="mt-6 max-w-[38rem] text-xl">{m.courses_intro()}</p>
        {courses.length === 0 ? (
          <p className="mt-12 max-w-[38rem] border-t-[3px] border-(--nest-forest-deep) pt-7 text-2xl leading-snug font-bold">
            {m.courses_empty()}
          </p>
        ) : (
          <ul className="mt-14 grid gap-16 lg:mt-20 lg:gap-24">
            {courses.map((course) => (
              <li key={course.id}>
                <NestCourse course={course} locale={props.locale} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
