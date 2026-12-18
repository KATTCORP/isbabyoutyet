import { everyClassCancelled } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { cn } from "@workspace/ui/lib/utils";

import { SessionCalendarButton } from "@/components/add-to-calendar";
import { CancelledClasses, CoursePrices, FACTS } from "@/components/course-card";
import { CAPS, DOT_BEFORE, HEADING, MapsLink } from "@/components/site-ui";
import {
  courseKindLabel,
  courseStartDate,
  isSingleClass,
  localized,
  sessionDayLabel,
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
      <p className={cn(CAPS, "text-muted-foreground")}>
        {m.book_kicker()}
        <span className={DOT_BEFORE}>{courseKindLabel(course.kind)}</span>
      </p>
      <h1 className={`${HEADING} mt-2 text-[clamp(2.4rem,10vw,3.5rem)]`} id="course-title">
        {localized(course.title, props.locale)}
      </h1>
      <p className="mt-3 text-base text-muted-foreground leading-normal sm:text-[1.0625rem]">
        {localized(course.summary, props.locale)}
      </p>
      <dl className={cn(FACTS, "mt-4 border-b border-border")}>
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li className="flex items-center gap-1 font-semibold" key={session.id}>
                {sessionDayLabel(course, { locale: props.locale, session })}
                {everyClassCancelled(course, session) ? null : (
                  <SessionCalendarButton course={course} locale={props.locale} session={session} />
                )}
              </li>
            ))}
          </ul>
          {isSingleClass(course) ? null : (
            <p className="mt-1 text-muted-foreground">
              <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
              <span className={DOT_BEFORE}>{m.course_weeks({ weeks: course.weeks })}</span>
            </p>
          )}
          <CancelledClasses course={course} locale={props.locale} />
        </dd>
        <dt>{m.course_where()}</dt>
        <dd>
          <MapsLink className="inline-block" venue={course.venue} />
        </dd>
        <dt>{m.course_price_label()}</dt>
        <dd>
          <CoursePrices course={course} locale={props.locale} />
        </dd>
      </dl>
    </section>
  );
}
