import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirCourses } from "@/components/designs/noir/noir-course-card";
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
import { quickBook } from "@/lib/quick-book";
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
        <NoirHero go="book" listed={quickBook(props.courses)} locale={props.locale} />
        <NoirWays classLink={{ cta: m.design_noir_way_cta(), href: COURSES_HREF }} />
        <NoirValues />
        <NoirCourses
          book="anchor"
          courses={coursesInBookingOrder(props.courses)}
          locale={props.locale}
        />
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
