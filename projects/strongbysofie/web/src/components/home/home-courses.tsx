import type { CourseVenue } from "@strongbysofie/backend/src/courses";

import { MapsLink, NoirIcon } from "@/components/designs/noir/noir-ui";
import { COURSE_INFO } from "@/lib/course-info";
import type { CourseInfo } from "@/lib/course-info";
import {
  courseKindLabel,
  priceLabel,
  sessionsPerWeekLabel,
  weekdayPlural,
} from "@/lib/course-format";
import { CONTACT_EMAIL, INSTAGRAM_URL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** An email to Sofie that already says which course it is about. */
function bookingMailto(course: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(m.home_mail_subject({ course }))}`;
}

type HomeCourseProps = {
  readonly info: CourseInfo;
  readonly locale: Locale;
  readonly venue: CourseVenue;
};

/**
 * One kind of course as the page describes it: what it is, the days and
 * times, how long a round is, where, and the price. Booking is an email or
 * an Instagram message to Sofie, so the two buttons open those.
 */
function HomeCourse(props: HomeCourseProps) {
  const title = courseKindLabel(props.info.kind);
  return (
    <article className="noir-course" id={props.info.kind}>
      <h3 className="noir-head text-[clamp(1.9rem,7.5vw,2.5rem)]">{title}</h3>
      <p className="noir-ash mt-2 text-base leading-normal sm:mt-3 sm:text-[1.0625rem]">
        {props.info.summary()}
      </p>

      <dl className="noir-course__facts mt-3 sm:mt-6">
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {props.info.sessions.map((session) => (
              <li key={session.weekday}>
                <span className="block font-semibold first-letter:uppercase">
                  {m.design_noir_session({
                    end: session.endTime,
                    start: session.startTime,
                    weekday: weekdayPlural(session.weekday),
                  })}
                </span>
                {session.note ? <span className="noir-ash block">{session.note()}</span> : null}
              </li>
            ))}
          </ul>
          <p className="noir-ash mt-1">{m.home_round_length({ weeks: props.info.weeks })}</p>
        </dd>

        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={props.venue} />
        </dd>

        <dt>{m.course_price_label()}</dt>
        <dd>
          <ul>
            {props.info.prices.map((price) => (
              <li className="flex items-baseline justify-between gap-4" key={price.sessionsPerWeek}>
                <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                <span className="font-semibold tabular-nums">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </dd>
      </dl>

      <div className="flex flex-col gap-3 border-t border-(--noir-line) pt-3.5 sm:flex-row sm:pt-6">
        <a
          aria-label={m.home_book_email_course({ course: title })}
          className="noir-button"
          href={bookingMailto(title)}
        >
          {m.home_book_email()}
          <NoirIcon className="size-4" name="arrow" />
        </a>
        <a
          aria-label={m.home_book_instagram_course({ course: title })}
          className="noir-button noir-button--line"
          href={INSTAGRAM_URL}
        >
          {m.home_book_instagram()}
        </a>
      </div>
    </article>
  );
}

type HomeCoursesProps = {
  readonly locale: Locale;
  readonly venue: CourseVenue;
};

/**
 * The courses, described rather than listed from the backend, and how to
 * book one: write to Sofie. She answers with the next start date.
 */
export function HomeCourses(props: HomeCoursesProps) {
  return (
    <section className="noir-light noir-light--paper" id="courses">
      <div className="mx-auto max-w-[76rem] px-5 py-16 sm:px-8 sm:py-28 lg:px-10">
        <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="noir-caps">{m.nav_courses()}</p>
            <h2 className="noir-head noir-h2 mt-3">{m.home_courses_title()}</h2>
            <p className="noir-ash mt-5 max-w-[28rem]">{m.home_courses_intro()}</p>

            <div className="mt-8 max-w-[28rem] border-t-[3px] border-(--noir-ink) pt-5">
              <h3 className="noir-head text-[1.75rem]">{m.home_book_title()}</h3>
              <p className="mt-3">{m.home_book_body()}</p>
              <p className="noir-ash mt-3 text-[0.9375rem]">{m.home_courses_note()}</p>
            </div>
          </div>
          <ul className="grid gap-16 sm:gap-20">
            {COURSE_INFO.map((info) => (
              <li key={info.kind}>
                <HomeCourse info={info} locale={props.locale} venue={props.venue} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
