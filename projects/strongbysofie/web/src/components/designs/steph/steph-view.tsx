import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { StephCourse } from "@/components/designs/steph/steph-course-card";
import { StephHero } from "@/components/designs/steph/steph-hero";
import {
  StephAbout,
  StephBabies,
  StephContact,
  StephFaq,
  StephFooter,
  StephTraining,
  StephWords,
} from "@/components/designs/steph/steph-sections";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type StephViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
  { id: "courses", label: m.nav_courses },
  { id: "about", label: m.nav_about },
  { id: "faq", label: m.nav_faq },
  { id: "contact", label: m.nav_contact },
] as const satisfies ReadonlyArray<NavItem>;

function anchorHref(id: string) {
  return `#${id}`;
}

/**
 * "Steph": the quiet page, made from feedback on the first eight. A new
 * mum's head is tired, so each screen holds one thing, in one column, with
 * air around it. One colour, and it only ever marks booking. One photo per
 * section, one shape for every photo, and nothing that moves.
 *
 * @internal Presentational; the `/designs/steph` route feeds it.
 */
export function StephView(props: StephViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="steph min-h-dvh overflow-x-clip">
      <StephHeader />
      <main>
        <StephHero courses={props.courses} locale={props.locale} />
        <StephCourses courses={props.courses} locale={props.locale} />
        <StephWords />
        <StephTraining />
        <StephBabies venue={venue} />
        <StephAbout />
        <StephFaq />
        <StephContact venue={venue} />
      </main>
      <StephFooter />
    </div>
  );
}

function StephHeader() {
  return (
    <header className="mx-auto flex max-w-[68rem] items-center justify-between gap-4 px-5 pt-3 sm:px-8 sm:pt-6">
      <a className="steph-serif flex min-h-11 items-center text-[1.35rem]" href={anchorHref("top")}>
        {m.app_name()}
      </a>
      <div className="flex items-center gap-6">
        <nav aria-label={m.design_steph_nav_label()} className="max-md:hidden">
          <ul className="flex gap-7 text-base">
            {navItems.map((item) => (
              <li key={item.id}>
                <a
                  className="inline-flex min-h-11 items-center underline-offset-8 hover:underline"
                  href={anchorHref(item.id)}
                >
                  {item.label()}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <LocaleSwitcher />
      </div>
    </header>
  );
}

/** Open rounds first, then the full ones, then what is over. */
function coursesInBookingOrder(courses: ReadonlyArray<PublicCourse>) {
  const order = { closed: 2, full: 1, open: 0 } as const satisfies Record<
    PublicCourse["status"],
    number
  >;
  return courses.toSorted(
    (a, b) => order[a.status] - order[b.status] || a.startDate.localeCompare(b.startDate),
  );
}

function StephCourses(props: StephViewProps) {
  const courses = coursesInBookingOrder(props.courses);
  return (
    <section className="bg-(--steph-tint)" id="courses">
      <div className="mx-auto max-w-[68rem] px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-[42rem]">
          <h2 className="steph-serif steph-h2">{m.courses_title()}</h2>
          <p className="steph-muted mt-4 sm:mt-6">{m.courses_intro()}</p>
          {courses.length === 0 ? (
            <p className="steph-serif mt-10 border-t border-(--steph-line) pt-8 text-2xl leading-snug">
              {m.courses_empty()}
            </p>
          ) : (
            <ul className="mt-12 grid gap-20 sm:mt-16 sm:gap-28">
              {courses.map((course) => (
                <li key={course.id}>
                  <StephCourse course={course} locale={props.locale} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
