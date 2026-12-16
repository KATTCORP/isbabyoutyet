import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { MapsLink } from "@/components/designs/noir/noir-ui";
import {
  courseKindLabel,
  courseStartDate,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
  sessionsPerWeekLabel,
} from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * The course a booking page books, in brief: what it is, when, where and
 * what it costs. The places left are on the form's days, right below.
 */
export function CourseBrief(props: { course: PublicCourse; locale: Locale }) {
  const course = props.course;
  return (
    <section aria-labelledby="course-title">
      <p className="noir-caps noir-ash">
        {m.book_kicker()}
        <span className="noir-dot">{courseKindLabel(course.kind)}</span>
      </p>
      <h1 className="noir-head mt-2 text-[clamp(2.4rem,10vw,3.5rem)]" id="course-title">
        {localized(course.title, props.locale)}
      </h1>
      <p className="noir-ash mt-3 text-base leading-normal sm:text-[1.0625rem]">
        {localized(course.summary, props.locale)}
      </p>
      <dl className="noir-course__facts mt-4 border-b border-(--noir-line)">
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li className="font-semibold" key={session.id}>
                {sessionDayLabel(course, { locale: props.locale, session })}
              </li>
            ))}
          </ul>
          {isSingleClass(course) ? null : (
            <p className="noir-ash mt-1">
              <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
              <span className="noir-dot">{m.course_weeks({ weeks: course.weeks })}</span>
            </p>
          )}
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
    </section>
  );
}
