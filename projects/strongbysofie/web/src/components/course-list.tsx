import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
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
import { googleMapsUrl, venueLine } from "@/lib/maps";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/**
 * A plain list of the public courses. This page is a placeholder; the real
 * course sections live in the design variants.
 */
export function CourseList(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6" id="courses">
      <h2 className="font-display text-5xl uppercase">{m.courses_title()}</h2>
      {props.courses.length === 0 ? (
        <p className="mt-6 max-w-xl text-muted-foreground">{m.courses_empty()}</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {props.courses.map((course) => (
            <li
              className="scroll-mt-4 rounded-lg border border-border bg-card p-6"
              id={`book-${course.slug}`}
              key={course.id}
            >
              <p className="text-xs font-semibold tracking-[0.2em] text-accent uppercase">
                {courseKindLabel(course.kind)} · {courseStatusLabel(course.status)}
              </p>
              <h3 className="mt-2 font-display text-3xl uppercase">
                {localized(course.title, props.locale)}
              </h3>
              <p className="mt-2 text-muted-foreground">
                {localized(course.summary, props.locale)}
              </p>
              <p className="mt-4 text-sm">
                {m.course_starts({ date: courseStartDate(course, props.locale) })} ·{" "}
                {m.course_weeks({ weeks: course.weeks })}
              </p>
              <p className="mt-2 text-sm">
                <a
                  className="underline underline-offset-4 hover:text-accent"
                  href={googleMapsUrl(course.venue)}
                  rel="noopener"
                  target="_blank"
                >
                  {venueLine(course.venue)}
                </a>
              </p>
              <ul className="mt-2 text-sm">
                {course.sessions.map((session) => (
                  <li key={session.id}>
                    {weekdayPlural(session.weekday)} {sessionTime(session)}
                    {session.note ? ` · ${localized(session.note, props.locale)}` : null}
                  </li>
                ))}
              </ul>
              <ul className="mt-2 text-sm text-muted-foreground">
                {course.prices.map((price) => (
                  <li key={price.sessionsPerWeek}>
                    {sessionsPerWeekLabel(price.sessionsPerWeek)}:{" "}
                    {priceLabel(price.amountSek, props.locale)}
                  </li>
                ))}
              </ul>
              <AddToCalendar
                className="mt-4 text-sm [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-accent [&_summary]:cursor-pointer [&_summary]:font-semibold [&_ul]:mt-2 [&_ul]:grid [&_ul]:gap-1"
                course={course}
                locale={props.locale}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
