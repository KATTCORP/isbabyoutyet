import { MALMO_MUAY_THAI } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { cn } from "@workspace/ui/lib/utils";

import { CourseList } from "@/components/course-card";
import { Hero, HeroFrame } from "@/components/home/hero";
import { About, Faq, NextStep, Training, Values, Ways } from "@/components/home/home-sections";
import type { TrainingCourseLinks } from "@/components/home/home-sections";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { BUTTON, LINE_BUTTON, LineIcon, SITE_PAGE } from "@/components/site-ui";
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
};

/**
 * The home page. With a course that is open or full it
 * shows the courses: the open ones listed in the first screen, each going
 * straight to its booking form, and every open or full course's card
 * further down, each with its "Boka" to the same form. With none (finished courses don't count) it is the page
 * that says what the training is and that you book by emailing Sofie or
 * writing to her on Instagram.
 *
 * @internal Presentational; the `/` route feeds it.
 */
export function HomeView(props: HomeViewProps) {
  const listed = props.courses.filter((course) => isListed(course));
  return listed.length === 0 ? (
    <HomeWithoutCourses />
  ) : (
    <HomeWithCourses courses={listed} locale={props.locale} />
  );
}

/** Courses to book: every "book" on the page leads to the courses section. */
function HomeWithCourses(props: HomeViewProps) {
  const bookable = props.courses.filter((course) => isBookable(course));
  return (
    <div className={cn(SITE_PAGE, "min-h-dvh overflow-x-clip")}>
      <SiteHeader hasCourses home />
      <main>
        <Hero listed={quickBook(bookable)} locale={props.locale} />
        <Ways classLink={{ cta: m.home_way_cta_book(), href: COURSES_HREF }} />
        <Values />
        <CourseList book="form" courses={props.courses} locale={props.locale} />
        <Training
          babies={m.home_babies_body()}
          courseLinks={courseLinks(bookable)}
          venue={MALMO_MUAY_THAI}
        />
        <About />
        <Faq />
        <NextStep
          bookHref={COURSES_HREF}
          bookStep={m.home_step_book_body_here()}
          venue={MALMO_MUAY_THAI}
        />
      </main>
      <SiteFooter />
    </div>
  );
}

/** Nothing to book on the page: booking is an email or an Instagram message to Sofie. */
function HomeWithoutCourses() {
  return (
    <div className={cn(SITE_PAGE, "min-h-dvh overflow-x-clip")}>
      <SiteHeader hasCourses={false} home />
      <main>
        <HeroFrame>
          <p className="max-w-[26rem] text-muted-foreground">{m.home_hero_book()}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a className={BUTTON} href={MAILTO}>
              {m.home_cta_email()}
              <LineIcon className="size-4" name="arrow" />
            </a>
            <a className={LINE_BUTTON} href={INSTAGRAM_URL}>
              {m.home_cta_instagram()}
            </a>
          </div>
        </HeroFrame>
        <Ways classLink={{ cta: m.home_way_cta(), href: TRAINING_HREF }} />
        <Values />
        <Training
          babies={m.home_babies_body()}
          courseLinks={NO_COURSE_LINKS}
          venue={MALMO_MUAY_THAI}
        />
        <About />
        <Faq />
        <NextStep bookHref={MAILTO} bookStep={m.home_step_book_body()} venue={MALMO_MUAY_THAI} />
      </main>
      <SiteFooter />
    </div>
  );
}
