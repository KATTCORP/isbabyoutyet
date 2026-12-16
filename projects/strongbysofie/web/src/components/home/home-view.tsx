import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirHeader } from "@/components/designs/noir/noir-header";
import { NoirHero, NoirHeroFrame } from "@/components/designs/noir/noir-hero";
import {
  NoirAbout,
  NoirFaq,
  NoirFooter,
  NoirNext,
  NoirTraining,
  NoirValues,
  NoirWays,
} from "@/components/designs/noir/noir-sections";
import { NoirIcon } from "@/components/designs/noir/noir-ui";
import { HomeCourses } from "@/components/home/home-courses";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** The page's own courses section, where its "book" links lead once there are courses. */
const COURSES_HREF = "#courses";

/** Where "Läs mer" on a class card leads while the page has no course list. */
const TRAINING_HREF = "#training";

type HomeViewProps = {
  /** The public courses, bookable ones first (`usePublicCourses`). */
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/** Courses a visitor can act on: open for booking, or full with a waiting list. Finished ones are left out. */
function currentCourses(courses: ReadonlyArray<PublicCourse>) {
  return courses.filter((course) => course.status !== "closed");
}

/**
 * The home page, in the Noir design. Courses show up as soon as Sofie has
 * added ones that are open or full: the open ones in the first screen, each
 * a jump to its own block further down, where everything about it and its
 * one way to book are. Until then the page has no course list at all and
 * sends people to her email and Instagram instead.
 *
 * @internal Presentational; the `/` route feeds it.
 */
export function HomeView(props: HomeViewProps) {
  const courses = currentCourses(props.courses);
  const hasCourses = courses.length > 0;
  const venue = courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader hasCourses={hasCourses} />
      <main>
        {hasCourses ? (
          <NoirHero courses={courses} locale={props.locale} />
        ) : (
          <NoirHeroFrame>
            <p className="mt-5 max-w-[26rem] text-(--noir-ash) lg:mt-7">{m.home_hero_book()}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a className="noir-button" href={MAILTO}>
                {m.home_cta_email()}
                <NoirIcon className="size-4" name="arrow" />
              </a>
              <a className="noir-button noir-button--line" href={INSTAGRAM_URL}>
                {m.home_cta_instagram()}
              </a>
            </div>
          </NoirHeroFrame>
        )}
        <NoirWays
          classLink={
            hasCourses
              ? { cta: m.design_noir_way_cta(), href: COURSES_HREF }
              : { cta: m.home_way_cta(), href: TRAINING_HREF }
          }
        />
        <NoirValues />
        {hasCourses ? <HomeCourses courses={courses} locale={props.locale} /> : null}
        <NoirTraining babies={m.home_babies_body()} venue={venue} />
        <NoirAbout />
        <NoirFaq />
        <NoirNext
          bookHref={hasCourses ? COURSES_HREF : MAILTO}
          bookStep={m.home_step_book_body()}
          venue={venue}
        />
      </main>
      <NoirFooter />
    </div>
  );
}
