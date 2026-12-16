import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { MapsLink, NoirIcon } from "@/components/designs/noir/noir-ui";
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

type NoirCourseProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/**
 * Booking is an email to Sofie for now, with the course already in the
 * subject line.
 */
function bookingHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(m.home_mail_subject({ course: title }))}`;
}

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course on the cream page, under a heavy black rule: its name in the
 * condensed capitals, then when, where and the price as a ruled list, and a
 * black button. On a phone the whole course down to the calendar link is one
 * screen. `BookLink` lands on its id.
 */
export function NoirCourse(props: NoirCourseProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article className="noir-course" id={`book-${course.slug}`}>
      <p className="noir-caps noir-ash">
        {courseKindLabel(course.kind)}
        {isOpen ? null : (
          <span className="noir-dot font-semibold text-(--noir-ink)">
            {courseStatusLabel(course.status)}
          </span>
        )}
      </p>
      <h3 className="noir-head mt-1 text-[clamp(1.9rem,7.5vw,2.5rem)]">{title}</h3>
      <p className="noir-ash mt-2 text-base leading-normal sm:mt-3 sm:text-[1.0625rem]">
        {localized(course.summary, props.locale)}
      </p>

      <dl className="noir-course__facts mt-3 sm:mt-6">
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li key={session.id}>
                <span className="block font-semibold first-letter:uppercase">
                  {m.design_noir_session({
                    end: session.endTime,
                    start: session.startTime,
                    weekday: weekdayPlural(session.weekday),
                  })}
                </span>
                {session.note ? (
                  <span className="noir-ash block">{localized(session.note, props.locale)}</span>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="noir-ash mt-1">
            <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
            <span className="noir-dot">{m.course_weeks({ weeks: course.weeks })}</span>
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

      <div className="flex flex-col gap-x-6 gap-y-1 border-t border-(--noir-line) pt-3.5 sm:flex-row sm:items-start sm:pt-6">
        {isOpen ? (
          <a
            aria-label={m.design_noir_book_course({ course: title })}
            className="noir-button max-sm:w-full"
            href={bookingHref(title)}
          >
            {m.course_book()}
            <NoirIcon className="size-4" name="arrow" />
          </a>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_noir_waitlist_course({ course: title })}
            className="noir-button noir-button--line max-sm:w-full"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="noir-calendar max-sm:text-center"
          course={course}
          locale={props.locale}
        />
      </div>
    </article>
  );
}
