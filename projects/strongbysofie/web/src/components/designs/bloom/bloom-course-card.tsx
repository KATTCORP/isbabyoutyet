import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { BloomArrow, BloomExternal } from "@/components/designs/bloom/bloom-ornaments";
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
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type BloomCourseCardProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** The colour of the arch: apricot for mums, terracotta for the women's class. */
const kindClass = {
  mammatraning: "bloom-course--mammatraning",
  tjejtraning: "bloom-course--tjejtraning",
} as const satisfies Record<CourseKind, string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course as a doorway: an arched colour field with the kind, status,
 * title and start, then Sofie's summary, weekday and time in display serif,
 * the place, the prices and the way in. On a phone the arch is shallow and
 * every fact sits tight, so the whole course fits one screen. A full or
 * finished course keeps its warmth but loses the colour and the filled
 * button.
 */
export function BloomCourseCard(props: BloomCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article
      className={`bloom-course ${kindClass[course.kind]} ${isOpen ? "" : "bloom-course--shut"}`}
      id={`book-${course.slug}`}
    >
      <header className="bloom-course__arch">
        <p className="bloom-course__chips">
          <span>{courseKindLabel(course.kind)}</span>
          <span className="bloom-course__status">{courseStatusLabel(course.status)}</span>
        </p>
        <h3 className="bloom-display bloom-course__title">{title}</h3>
        <p className="bloom-dots bloom-course__facts">
          <span className="inline-block">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
          <span className="inline-block">{m.course_weeks({ weeks: course.weeks })}</span>
        </p>
      </header>

      <div className="bloom-course__body">
        <p className="bloom-course__summary">{localized(course.summary, props.locale)}</p>

        <h4 className="sr-only">{m.course_when()}</h4>
        <ul className="bloom-course__sessions">
          {course.sessions.map((session) => (
            <li key={session.id}>
              <p className="bloom-display">
                <span className="first-letter:uppercase">{weekdayPlural(session.weekday)}</span>
                <span className="whitespace-nowrap tabular-nums">{sessionTime(session)}</span>
              </p>
              {session.note ? (
                <p className="bloom-italic bloom-course__note">
                  {localized(session.note, props.locale)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        <h4 className="bloom-course__label">{m.course_where()}</h4>
        <a
          aria-label={m.design_bloom_open_map_venue({
            address: course.venue.address,
            venue: course.venue.name,
          })}
          className="bloom-course__venue group"
          href={googleMapsUrl(course.venue)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <address className="not-italic">
            <span className="block font-extrabold">{course.venue.name}</span>
            <span className="bloom-dots block">
              <span>{course.venue.address}</span>
              <span>{course.venue.city}</span>
            </span>
          </address>
          <span className="bloom-course__map">
            <BloomExternal className="size-5 sm:size-6" />
          </span>
        </a>

        <h4 className="bloom-course__label">{m.course_price_label()}</h4>
        <ul className="bloom-course__prices">
          {course.prices.map((price) => (
            <li key={price.sessionsPerWeek}>
              <span className="block font-bold">{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
              <span className="bloom-course__price bloom-display block whitespace-nowrap">
                {priceLabel(price.amountSek, props.locale)}
              </span>
            </li>
          ))}
        </ul>

        <div className="bloom-course__actions">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_bloom_book_course({ course: title })}
              className="bloom-button bloom-button--plum w-full sm:min-h-16 sm:text-xl"
              course={course}
            >
              {m.course_book()}
              <BloomArrow className="size-6" />
            </BookLink>
          ) : null}
          {course.status === "full" ? (
            <a
              aria-label={m.design_bloom_waitlist_course({ course: title })}
              className="bloom-button bloom-button--outline w-full text-(--bloom-plum)"
              href={waitlistHref(title)}
            >
              {m.course_join_waitlist()}
            </a>
          ) : null}
          <AddToCalendar className="bloom-calendar" course={course} locale={props.locale} />
        </div>
      </div>
    </article>
  );
}
