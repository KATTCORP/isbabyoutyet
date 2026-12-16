import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirCourse } from "@/components/designs/noir/noir-course-card";
import { NoirHero } from "@/components/designs/noir/noir-hero";
import {
  NoirAbout,
  NoirFaq,
  NoirFooter,
  NoirNext,
  NoirTraining,
  NoirValues,
  NoirWays,
} from "@/components/designs/noir/noir-sections";
import { NoirLogo } from "@/components/designs/noir/noir-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NoirViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

type NavItem = {
  readonly id: string;
  readonly label: () => string;
};

const navItems = [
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
 * "Noir": the mood board sent for the site, built as a page with Sofie's own
 * photos in their own colours. A black first and last screen with blush,
 * cream and paper pages between, the block-letter logo, wide capitals and one
 * handwritten line. The board's order is kept (hero,
 * three ways to train, four signs, "mer än bara träning", the next step),
 * with the courses themselves on a cream page after the signs.
 *
 * @internal Presentational; the `/designs/noir` route feeds it.
 */
export function NoirView(props: NoirViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader />
      <main>
        <NoirHero courses={props.courses} locale={props.locale} />
        <NoirWays />
        <NoirValues />
        <NoirCourses courses={props.courses} locale={props.locale} />
        <NoirTraining venue={venue} />
        <NoirAbout />
        <NoirFaq />
        <NoirNext venue={venue} />
      </main>
      <NoirFooter />
    </div>
  );
}

function NoirHeader() {
  return (
    <header className="mx-auto flex max-w-[76rem] items-center justify-between gap-4 px-5 py-2 sm:px-8 lg:px-10 lg:py-3">
      <a className="flex min-h-11 items-center" href={anchorHref("top")}>
        <NoirLogo className="w-[6.5rem] lg:w-[9rem]" />
      </a>
      <nav aria-label={m.design_noir_nav_label()} className="max-lg:hidden">
        <ul className="noir-caps flex gap-8 text-[0.75rem]">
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
      <div className="flex items-center gap-2">
        <span className="max-sm:hidden">
          <a className="noir-button" href={anchorHref("courses")}>
            {m.design_noir_book_now()}
          </a>
        </span>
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

function NoirCourses(props: NoirViewProps) {
  const courses = coursesInBookingOrder(props.courses);
  return (
    <section className="noir-light noir-light--paper" id="courses">
      <div className="mx-auto max-w-[76rem] px-5 py-16 sm:px-8 sm:py-28 lg:px-10">
        <div className="grid gap-x-20 gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="noir-caps">{m.nav_courses()}</p>
            <h2 className="noir-head noir-h2 mt-3">{m.courses_title()}</h2>
            <p className="noir-ash mt-5 max-w-[28rem]">{m.courses_intro()}</p>
          </div>
          {courses.length === 0 ? (
            <p className="noir-head border-t-[3px] border-(--noir-ink) pt-6 text-[1.75rem] leading-tight">
              {m.courses_empty()}
            </p>
          ) : (
            <ul className="grid gap-16 sm:gap-20">
              {courses.map((course) => (
                <li key={course.id}>
                  <NoirCourse course={course} locale={props.locale} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
