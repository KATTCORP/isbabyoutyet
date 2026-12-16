import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirCourse } from "@/components/designs/noir/noir-course-card";
import { NoirHeader } from "@/components/designs/noir/noir-header";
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
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The page's own courses section, where its "book" links lead. */
const COURSES_HREF = "#courses";

type NoirViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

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
      <NoirHeader hasCourses />
      <main>
        <NoirHero courses={props.courses} locale={props.locale} />
        <NoirWays classLink={{ cta: m.design_noir_way_cta(), href: COURSES_HREF }} />
        <NoirValues />
        <NoirCourses courses={props.courses} locale={props.locale} />
        <NoirTraining babies={m.babies_body()} venue={venue} />
        <NoirAbout isDraft />
        <NoirFaq />
        <NoirNext bookHref={COURSES_HREF} bookStep={m.design_noir_step_book_body()} venue={venue} />
      </main>
      <NoirFooter hasDesignsLink />
    </div>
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
