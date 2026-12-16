import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { MAILTO_HREF } from "@/components/designs/kinetic/kinetic-links";
import {
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  localized,
  priceLabel,
  sessionTime,
  sessionsPerWeekLabel,
  weekdayPlural,
} from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type KineticCourseCardProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/**
 * A course on a paper card: kind and status up top, then the days and times
 * she plans her week around, then when, where, what it costs, and one button.
 */
export function KineticCourseCard(props: KineticCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const headingId = `kt-course-${course.slug}`;

  return (
    <article
      aria-labelledby={headingId}
      className="kt-card"
      data-kind={course.kind}
      data-status={course.status}
      id={`book-${course.slug}`}
    >
      <div className="kt-card__head">
        <p className="kt-card__kind">{courseKindLabel(course.kind)}</p>
        <p className="kt-card__status">{courseStatusLabel(course.status)}</p>
      </div>

      <h3 className="kt-card__title" id={headingId}>
        {title}
      </h3>
      <p className="kt-card__summary">{localized(course.summary, props.locale)}</p>

      <ul className="kt-card__sessions">
        {course.sessions.map((session) => (
          <li className="kt-session" key={session.id}>
            <span className="kt-session__day">{weekdayPlural(session.weekday)}</span>
            <span className="kt-session__time">{sessionTime(session)}</span>
            {session.note ? (
              <span className="kt-session__note">{localized(session.note, props.locale)}</span>
            ) : null}
          </li>
        ))}
      </ul>

      <dl className="kt-card__facts">
        <div className="kt-card__fact">
          <dt>{m.course_when()}</dt>
          <dd className="kt-card__dots">
            <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>{" "}
            <span>{m.course_weeks({ weeks: course.weeks })}</span>
          </dd>
        </div>
        <div className="kt-card__fact">
          <dt>{m.course_where()}</dt>
          <dd>
            <a
              className="kt-card__dots kt-card__map"
              href={googleMapsUrl(course.venue)}
              rel="noopener"
              target="_blank"
            >
              <span>{course.venue.name}</span> <span>{course.venue.address}</span>{" "}
              <span>{course.venue.city}</span>
            </a>
          </dd>
        </div>
        <div className="kt-card__fact">
          <dt>{m.course_price_label()}</dt>
          <dd>
            <ul className="kt-card__prices">
              {course.prices.map((price) => (
                <li className="kt-card__price-row" key={price.sessionsPerWeek}>
                  <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                  <span className="kt-card__price">
                    {priceLabel(price.amountSek, props.locale)}
                  </span>
                </li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>

      <div className="kt-card__cta">
        <CourseAction course={course} title={title} />
        <AddToCalendar className="kt-calendar" course={course} locale={props.locale} />
      </div>
    </article>
  );
}

type CourseActionProps = {
  readonly course: PublicCourse;
  readonly title: string;
};

function CourseAction(props: CourseActionProps) {
  switch (props.course.status) {
    case "open":
      return (
        <BookLink
          ariaLabel={m.design_kinetic_book_course({ course: props.title })}
          className="kt-btn kt-btn--wide"
          course={props.course}
        >
          {m.course_book()}
        </BookLink>
      );
    case "full":
      return (
        <a className="kt-btn kt-btn--paper kt-btn--wide" href={MAILTO_HREF}>
          {m.course_join_waitlist()}
        </a>
      );
    case "closed":
      return null;
    default: {
      const exhaustive: never = props.course.status;
      return exhaustive;
    }
  }
}
