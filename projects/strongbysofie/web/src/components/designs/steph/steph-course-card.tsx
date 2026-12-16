import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { MapsLink } from "@/components/designs/steph/steph-ui";
import {
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  localized,
  priceLabel,
  sessionsPerWeekLabel,
  weekdayPlural,
} from "@/lib/course-format";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type StephCourseProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course, read top to bottom in the order a tired head asks: what is it,
 * when, where, how much, and then the one button. No box, no badge, no
 * colour except that button; a course you can't book has no filled button at
 * all. On a phone the whole course down to the calendar link is one screen.
 * `BookLink` lands on its id.
 */
export function StephCourse(props: StephCourseProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article id={`book-${course.slug}`}>
      <p className="steph-label">
        {courseKindLabel(course.kind)}
        {isOpen ? null : (
          <span className="steph-dot text-(--steph-ink)">{courseStatusLabel(course.status)}</span>
        )}
      </p>
      <h3 className="steph-serif steph-h3 mt-1.5">{title}</h3>
      <p className="steph-muted mt-2 text-base leading-normal sm:mt-3 sm:text-[1.0625rem]">
        {localized(course.summary, props.locale)}
      </p>

      <dl className="steph-course__facts mt-4 sm:mt-6">
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li key={session.id}>
                <span className="block font-semibold first-letter:uppercase">
                  {m.design_steph_session({
                    end: session.endTime,
                    start: session.startTime,
                    weekday: weekdayPlural(session.weekday),
                  })}
                </span>
                {session.note ? (
                  <span className="steph-muted block">{localized(session.note, props.locale)}</span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="steph-muted mt-1">
            <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
            <span className="steph-dot">{m.course_weeks({ weeks: course.weeks })}</span>
          </p>
        </dd>

        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={course.venue} />
        </dd>

        <dt>{m.course_price_label()}</dt>
        <dd>
          <ul>
            {course.prices.map((price) => (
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

      <div className="mt-1 flex flex-col gap-x-6 gap-y-1 border-t border-(--steph-line) pt-4 sm:flex-row sm:items-start sm:pt-6">
        {isOpen ? (
          <BookLink
            ariaLabel={m.design_steph_book_course({ course: title })}
            className="steph-book max-sm:w-full"
            course={course}
          >
            {m.course_book()}
          </BookLink>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_steph_waitlist_course({ course: title })}
            className="steph-book steph-book--quiet max-sm:w-full"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="steph-calendar max-sm:text-center sm:mt-1"
          course={course}
          locale={props.locale}
        />
      </div>
    </article>
  );
}
