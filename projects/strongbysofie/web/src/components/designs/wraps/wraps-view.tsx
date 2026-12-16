import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { WrapsCourseTag } from "@/components/designs/wraps/wraps-course-tag";
import { WrapsHeader, WrapsHero, WrapsPromises } from "@/components/designs/wraps/wraps-hero";
import {
  WrapsAbout,
  WrapsBabies,
  WrapsContactAndFooter,
  WrapsFaq,
  WrapsStatement,
  WrapsTerms,
  WrapsTraining,
  WrapsVenueAndCommunity,
} from "@/components/designs/wraps/wraps-sections";
import { WrapsSection } from "@/components/designs/wraps/wraps-ui";
import { INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type WrapsViewProps = {
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * "Handlindor" (hand wraps): Sofie's Instagram voice as a warm website. Her
 * heavy italic caps are the bold; a blush-and-cream page and one soft object
 * from the sport, the cotton hand wrap, are the friendly. The ribbon starts
 * at its thumb loop by the hero photo, winds down the page and ends at its
 * velcro tab in the footer. All motion is CSS and stops under
 * `prefers-reduced-motion`.
 *
 * @internal Presentational; the `/designs/wraps` route feeds it.
 */
export function WrapsView(props: WrapsViewProps) {
  const venue = props.courses[0]?.venue ?? MALMO_MUAY_THAI;
  return (
    <div className="wraps min-h-dvh overflow-x-clip">
      <WrapsHeader />
      <main>
        <WrapsHero courses={props.courses} locale={props.locale} />
        <WrapsPromises />
        <WrapsCourses courses={props.courses} locale={props.locale} />
        <WrapsStatement />
        <WrapsTraining />
        <WrapsBabies />
        <WrapsVenueAndCommunity venue={venue} />
        <WrapsAbout />
        <WrapsFaq />
        <WrapsTerms />
      </main>
      <WrapsContactAndFooter />
    </div>
  );
}

function WrapsCourses(props: WrapsViewProps) {
  return (
    <WrapsSection className="pt-8 lg:pt-14" cross id="courses" run="left">
      <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[1.25fr_1fr] lg:items-end">
        <h2 className="wraps-display wraps-h2">{m.courses_title()}</h2>
        <p className="wraps-measure lg:pb-2">{m.courses_intro()}</p>
      </div>
      {props.courses.length === 0 ? (
        <p className="wraps-tag mt-12 max-w-2xl px-8 py-9 text-xl">
          {m.courses_empty()}{" "}
          <a className="wraps-link" href={INSTAGRAM_URL} rel="noopener noreferrer" target="_blank">
            {m.contact_instagram_label()}
          </a>
        </p>
      ) : (
        <ul className="-mx-2 mt-10 grid gap-9 sm:mx-0 sm:mt-16 sm:gap-14 lg:mt-20 lg:gap-16">
          {props.courses.map((course) => (
            <li key={course.id}>
              <WrapsCourseTag course={course} locale={props.locale} />
            </li>
          ))}
        </ul>
      )}
    </WrapsSection>
  );
}
