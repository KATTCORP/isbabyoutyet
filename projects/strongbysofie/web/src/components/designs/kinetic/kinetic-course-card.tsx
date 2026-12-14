import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { bookHref, MAILTO_HREF } from "@/components/designs/kinetic/kinetic-links";
import {
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  localized,
  lowestPrice,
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

/** A course as a fight card: corner colour by kind, schedule, scoreboard prices, one big CTA. */
export function KineticCourseCard(props: KineticCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const headingId = `kt-course-${course.slug}`;
  const from = lowestPrice(course);

  return (
    <article
      aria-labelledby={headingId}
      className="kt-card kt-reveal"
      data-kind={course.kind}
      data-status={course.status}
    >
      <div className="kt-card__head">
        <p className="kt-card__kind">{courseKindLabel(course.kind)}</p>
        <p className="kt-card__status">{courseStatusLabel(course.status)}</p>
      </div>

      <h3 className="kt-card__title" id={headingId}>
        {title}
      </h3>
      {from === null ? null : (
        <p className="kt-card__from">
          {m.design_kinetic_from({ price: priceLabel(from, props.locale) })}
        </p>
      )}
      <p className="kt-card__summary">{localized(course.summary, props.locale)}</p>

      <dl className="kt-card__facts">
        <div className="kt-card__fact">
          <dt>{m.course_when()}</dt>
          <dd className="kt-card__dots">
            <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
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
              <span>{course.venue.name}</span>
              <span>{course.venue.address}</span>
              <span>{course.venue.city}</span>
            </a>
          </dd>
        </div>
      </dl>

      <ul className="kt-card__sessions">
        {course.sessions.map((session) => (
          <li className="kt-card__session" key={session.id}>
            <span className="kt-card__day">{weekdayPlural(session.weekday)}</span>
            <span className="kt-card__time">{sessionTime(session)}</span>
            {session.note ? (
              <span className="kt-card__note">{localized(session.note, props.locale)}</span>
            ) : null}
          </li>
        ))}
      </ul>

      <div className="kt-card__prices">
        <p className="kt-card__label">{m.course_price_label()}</p>
        <ul className="kt-card__price-list">
          {course.prices.map((price) => (
            <li className="kt-card__price-row" key={price.sessionsPerWeek}>
              <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
              <span className="kt-card__price">{priceLabel(price.amountSek, props.locale)}</span>
            </li>
          ))}
        </ul>
      </div>

      <CourseAction course={course} title={title} />
      <AddToCalendar className="kt-calendar" course={course} locale={props.locale} />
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
        <div className="kt-card__cta">
          <a
            aria-label={m.design_kinetic_book_course({ course: props.title })}
            className="kt-btn kt-btn--wide"
            href={bookHref(props.course.slug)}
          >
            <span className="kt-btn__label">{m.course_book()}</span>
          </a>
        </div>
      );
    case "full":
      return (
        <div className="kt-card__cta">
          <span aria-hidden="true" className="kt-stamp">
            {courseStatusLabel(props.course.status)}
          </span>
          <a className="kt-btn kt-btn--ghost kt-btn--wide" href={MAILTO_HREF}>
            <span className="kt-btn__label">{m.course_join_waitlist()}</span>
          </a>
        </div>
      );
    case "closed":
      return null;
    default: {
      const exhaustive: never = props.course.status;
      return exhaustive;
    }
  }
}
