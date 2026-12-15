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
 * booking sit together on the right.
 */
export function NestCourse(props: NestCourseProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article
      className="grid gap-x-16 gap-y-9 border-t-[3px] border-(--nest-forest-deep) pt-7 lg:grid-cols-[1.3fr_0.7fr] lg:pt-10"
      id={`course-${course.slug}`}
    >
      <div>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xl font-bold text-(--nest-forest)">{courseKindLabel(course.kind)}</p>
            <h3 className="nest-display mt-2 text-[clamp(2rem,7.5vw,3.75rem)] wrap-break-word hyphens-auto">
              {title}
            </h3>
          </div>
          <p className={`nest-sticker nest-status ${statusDisc[course.status]}`}>
            {courseStatusLabel(course.status)}
          </p>
        </div>
        <p className="mt-5 max-w-[36rem]">{localized(course.summary, props.locale)}</p>

        <h4 className="sr-only">{m.course_when()}</h4>
        <ul className="mt-8 grid gap-7">
          {course.sessions.map((session) => (
            <li key={session.id}>
              <p className={`nest-weekday ${isOpen ? "" : "opacity-60"}`}>
                {weekdayPlural(session.weekday)}
              </p>
              <p className="mt-2 text-[clamp(1.5rem,6vw,2.25rem)] leading-tight font-bold tracking-tight">
                {sessionTime(session)}
              </p>
              {session.note ? (
                <p className="mt-2 flex max-w-[32rem] items-start gap-2 leading-snug font-medium text-(--nest-forest-deep)">
                  <NestIcon className="mt-1 size-4.5 shrink-0" name="heart" />
                  {localized(session.note, props.locale)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-7">
        <p className="leading-snug">
          <span className="block text-2xl font-bold tracking-tight">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
          <span className="block">{m.course_weeks({ weeks: course.weeks })}</span>
        </p>

        <div>
          <h4 className="sr-only">{m.course_where()}</h4>
          <MapsLink className="" venue={course.venue} />
        </div>

        <div>
          <h4 className="font-bold">{m.course_price_label()}</h4>
          <ul className="mt-1 border-t-2 border-(--nest-forest-deep)">
            {course.prices.map((price) => (
              <li
                className="flex items-baseline justify-between gap-3 border-b border-(--nest-forest)/40 py-3"
                key={price.sessionsPerWeek}
              >
                <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                <span className="text-3xl leading-none font-extrabold tracking-tight whitespace-nowrap">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-2">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_nest_book_course({ course: title })}
              className="nest-button nest-button--forest min-h-16 text-xl"
              course={course}
            >
              {m.course_book()}
              <NestIcon className="size-6" name="arrow" />
            </BookLink>
          ) : null}
          {course.status === "full" ? (
            <a
              aria-label={m.design_nest_waitlist_course({ course: title })}
              className="nest-button nest-button--outline min-h-16"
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
