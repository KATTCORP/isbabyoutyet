import type { CourseVenue, PublicCourse } from "@strongbysofie/backend/src/courses";

import { NoirCourses } from "@/components/designs/noir/noir-course-card";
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
import type { TrainingCourseLinks } from "@/components/designs/noir/noir-sections";
import { NoirIcon } from "@/components/designs/noir/noir-ui";
import { isBookable, isListed } from "@/lib/course-spots";
import { quickBook } from "@/lib/quick-book";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

const MAILTO = `mailto:${CONTACT_EMAIL}`;

/** Where "Läs mer" on a class card leads while the page has no course list. */
const TRAINING_HREF = "#training";

/** The courses section, where every "book" link on the page leads once it has courses. */
const COURSES_HREF = "#courses";

/** No course on the page: the classes in "Så tränar vi" link nowhere. */
const NO_COURSE_LINKS: TrainingCourseLinks = { mammatraning: null, tjejtraning: null };

/** Each class's first course you can book, as a jump to its card on the page. */
function courseLinks(courses: ReadonlyArray<PublicCourse>): TrainingCourseLinks {
  const first = (kind: PublicCourse["kind"]) => {
    const course = courses.find((candidate) => candidate.kind === kind);
    return course === undefined ? null : `#book-${course.slug}`;
  };
  return { mammatraning: first("mammatraning"), tjejtraning: first("tjejtraning") };
}

type HomeViewProps = {
  /** The public courses, in the order to show them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
  /** Where the classes are: the default venue, linked to Google Maps. */
  readonly venue: CourseVenue;
};

/**
 * The home page, in the Noir design. With a course that is open or full it
 * shows the courses: the open ones listed in the first screen, each a jump
 * to its card further down, and on each card the one "Boka", which leads to
 * the booking form. With none (finished courses don't count) it is the page
 * that says what the training is and that you book by emailing Sofie or
 * writing to her on Instagram.
 *
 * @internal Presentational; the `/` route feeds it.
 */
export function HomeView(props: HomeViewProps) {
  const listed = props.courses.filter((course) => isListed(course));
  return listed.length === 0 ? (
    <HomeWithoutCourses venue={props.venue} />
  ) : (
    <HomeWithCourses courses={listed} locale={props.locale} venue={props.venue} />
  );
}

/** Courses to book: every "book" on the page leads to the courses section. */
function HomeWithCourses(props: HomeViewProps) {
  const bookable = props.courses.filter((course) => isBookable(course));
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader hasCourses />
      <main>
        <NoirHero go="show" listed={quickBook(bookable)} locale={props.locale} />
        <NoirWays classLink={{ cta: m.design_noir_way_cta(), href: COURSES_HREF }} />
        <NoirValues />
        <NoirCourses book="form" courses={props.courses} locale={props.locale} />
        <NoirTraining
          babies={m.home_babies_body()}
          courseLinks={courseLinks(bookable)}
          venue={props.venue}
        />
        <NoirAbout />
        <NoirFaq />
        <NoirNext
          bookHref={COURSES_HREF}
          bookStep={m.design_noir_step_book_body()}
          venue={props.venue}
        />
      </main>
      <NoirFooter />
    </div>
  );
}

/** Nothing to book on the page: booking is an email or an Instagram message to Sofie. */
function HomeWithoutCourses(props: Pick<HomeViewProps, "venue">) {
  return (
    <div className="noir min-h-dvh overflow-x-clip">
      <NoirHeader hasCourses={false} />
      <main>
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
        <NoirWays classLink={{ cta: m.home_way_cta(), href: TRAINING_HREF }} />
        <NoirValues />
        <NoirTraining
          babies={m.home_babies_body()}
          courseLinks={NO_COURSE_LINKS}
          venue={props.venue}
        />
        <NoirAbout />
        <NoirFaq />
        <NoirNext bookHref={MAILTO} bookStep={m.home_step_book_body()} venue={props.venue} />
      </main>
      <NoirFooter />
    </div>
  );
}
