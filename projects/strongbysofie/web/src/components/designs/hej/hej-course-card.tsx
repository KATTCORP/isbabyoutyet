import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { weekdayShort } from "@/components/designs/hej/hej-format";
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

type HejCourseCardProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** Butter for the mums' course, pink for the women's; a course you can't book rests on cream. */
const openCard = {
  mammatraning: "",
  tjejtraning: "hej-card--pink",
} as const satisfies Record<CourseKind, string>;

const openSticker = {
  mammatraning: "[--hej-sticker:var(--hej-coral)]",
  tjejtraning: "[--hej-sticker:var(--hej-butter)]",
} as const satisfies Record<CourseKind, string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/** The hero's "next start" ticket jumps to this card. */
export function courseCardId(course: Pick<PublicCourse, "slug">) {
  return `course-${course.slug}`;
}

/**
 * One course as a big colour card: the weekday and the time are the largest
 * thing on it, the status is a sticker on the corner, prices are chips.
 */
export function HejCourseCard(props: HejCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article
      className={`hej-card ${isOpen ? openCard[course.kind] : "hej-card--cream"}`}
      id={courseCardId(course)}
    >
      <p
        className={`hej-sticker hej-card__status ${isOpen ? openSticker[course.kind] : "[--hej-sticker:var(--hej-lilac)]"}`}
      >
        {courseStatusLabel(course.status)}
      </p>
      <p className="hej-card__kind">{courseKindLabel(course.kind)}</p>
      <h3 className="hej-display hej-card__title">{title}</h3>
      <p className="mt-3 text-[1.1rem] leading-normal">{localized(course.summary, props.locale)}</p>
      <ul className="hej-card__facts">
        <li className="hej-chip">
          {m.course_starts({ date: courseStartDate(course, props.locale) })}
        </li>
        <li className="hej-chip">{m.course_weeks({ weeks: course.weeks })}</li>
      </ul>

      <ul className="hej-card__sessions">
        {course.sessions.map((session) => (
          <li key={session.id}>
            <p className="sr-only">{`${weekdayPlural(session.weekday)} ${sessionTime(session)}`}</p>
            <p aria-hidden="true" className="hej-session">
              <span className="hej-session__day">{weekdayShort(session.weekday)}</span>
              <span className="hej-session__time">{session.startTime}</span>
              <span className="hej-session__end">{session.endTime}</span>
            </p>
            {session.note ? (
              <p className="hej-session__note">{localized(session.note, props.locale)}</p>
            ) : null}
          </li>
        ))}
      </ul>

      <a
        className="hej-place"
        href={googleMapsUrl(course.venue)}
        rel="noopener noreferrer"
        target="_blank"
      >
        <address className="not-italic">
          <span className="hej-place__name">{course.venue.name}</span>
          <span className="hej-place__address">{`${course.venue.address}, ${course.venue.city}`}</span>
        </address>
      </a>

      <ul className="hej-prices">
        {course.prices.map((price) => (
          <li className="hej-price" key={price.sessionsPerWeek}>
            <span className="hej-price__amount">{priceLabel(price.amountSek, props.locale)}</span>
            <span className="hej-price__often">{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
          </li>
        ))}
      </ul>

      <div className="hej-card__actions">
        {isOpen ? (
          <BookLink
            ariaLabel={m.design_hej_book_course({ course: title })}
            className="hej-btn hej-btn--ink hej-btn--arrow w-full"
            course={course}
          >
            {m.course_book()}
          </BookLink>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_hej_waitlist_course({ course: title })}
            className="hej-btn w-full [--hej-btn:var(--hej-butter)]"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar className="hej-cal" course={course} locale={props.locale} />
      </div>
    </article>
  );
}
