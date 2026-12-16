import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirCourse } from "@/components/designs/noir/noir-course-card";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type HomeCoursesProps = {
  /** The courses to show, in the order to show them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/**
 * The courses Sofie has put up, each with everything about it and its one
 * way to book. The hero's "Öppet för bokning" rows jump here.
 */
export function HomeCourses(props: HomeCoursesProps) {
  return (
    <section className="noir-light noir-light--paper" id="courses">
      <div className="mx-auto max-w-[76rem] px-5 py-16 sm:px-8 sm:py-28 lg:px-10">
        <div className="grid gap-x-20 gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="noir-caps">{m.nav_courses()}</p>
            <h2 className="noir-head noir-h2 mt-3">{m.courses_title()}</h2>
            <p className="noir-ash mt-5 max-w-[28rem]">{m.courses_intro()}</p>
          </div>
          <ul className="grid gap-16 sm:gap-20">
            {props.courses.map((course) => (
              <li key={course.id}>
                <NoirCourse course={course} locale={props.locale} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
