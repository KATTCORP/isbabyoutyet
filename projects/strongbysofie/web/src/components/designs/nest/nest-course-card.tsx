import type { PublicCourse, PublicCourseStatus } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { MapsLink, NestIcon } from "@/components/designs/nest/nest-ui";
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
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestCourseProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

const statusDisc = {
  closed: "nest-status--closed",
  full: "nest-status--full",
  open: "nest-status--open",
} as const satisfies Record<PublicCourseStatus, string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course, laid open on the page rather than boxed in: the weekday and
 * the time are the biggest words, the status is a disc, and price and
 * booking sit together on the right. On a phone the same parts are set as a
 * timetable, so the whole course down to Boka is one screen. `BookLink`
 * lands on its id.
 */
export function NestCourse(props: NestCourseProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article className="nest-course" id={`book-${course.slug}`}>
      <div>
        <div className="nest-course__head">
          <p className="nest-course__kind">{courseKindLabel(course.kind)}</p>
          <h3 className="nest-display nest-course__title">{title}</h3>
          <p className={`nest-sticker nest-status ${statusDisc[course.status]}`}>
            {courseStatusLabel(course.status)}
          </p>
        </div>
        <p className="nest-course__summary">{localized(course.summary, props.locale)}</p>

        <h4 className="sr-only">{m.course_when()}</h4>
        <ul className="nest-course__sessions">
          {course.sessions.map((session) => (
            <li key={session.id}>
              <p className={`nest-weekday ${isOpen ? "" : "opacity-60"}`}>
                {weekdayPlural(session.weekday)}
              </p>
              <p className="nest-course__time">{sessionTime(session)}</p>
              {session.note ? (
                <p className="nest-course__note">
                  <NestIcon className="mt-1 size-4.5 shrink-0" name="heart" />
                  {localized(session.note, props.locale)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="nest-course__side">
        <p className="nest-course__dates">
          <span className="nest-course__start">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
          <span>{m.course_weeks({ weeks: course.weeks })}</span>
        </p>

        <div>
          <h4 className="sr-only">{m.course_where()}</h4>
          <MapsLink className="nest-course__venue" venue={course.venue} />
        </div>

        <div>
          <h4 className="nest-course__price-label">{m.course_price_label()}</h4>
          <ul className="nest-course__prices">
            {course.prices.map((price) => (
              <li key={price.sessionsPerWeek}>
                <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                <span className="nest-course__amount">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="nest-course__actions">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_nest_book_course({ course: title })}
              className="nest-button nest-button--forest nest-course__book"
              course={course}
            >
              {m.course_book()}
              <NestIcon className="size-6" name="arrow" />
            </BookLink>
          ) : null}
          {course.status === "full" ? (
            <a
              aria-label={m.design_nest_waitlist_course({ course: title })}
              className="nest-button nest-button--outline nest-course__book"
              href={waitlistHref(title)}
            >
              <NestIcon className="size-5 shrink-0" name="mail" />
              {m.course_join_waitlist()}
            </a>
          ) : null}
          <AddToCalendar className="nest-calendar" course={course} locale={props.locale} />
        </div>
      </div>
    </article>
  );
}
