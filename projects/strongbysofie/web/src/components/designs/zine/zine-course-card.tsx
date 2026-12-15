import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { ZineArrowRight, ZinePin } from "@/components/designs/zine/zine-doodles";
import { courseAnchorId } from "@/components/designs/zine/zine-pages";
import { Tape } from "@/components/designs/zine/zine-ui";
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

type ZineCourseCardProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course as a schedule note pinned to the club board. Its parent is a
 * size container: in a column the note reads top to bottom (what, when and
 * where, price and booking); a note with a whole row to itself lays the same
 * three parts side by side.
 *
 * On a phone the whole note fits one screen, so everything about a course is
 * in view when a booking link lands on it: moderate type, the session day and
 * time on one line, prices side by side. From `sm` up it gets its room back.
 */
export function ZineCourseCard(props: ZineCourseCardProps) {
  const course = props.course;
  const isOpen = course.status === "open";
  return (
    <article
      className={`zine-note zine-grid-paper relative flex h-full flex-col gap-y-2 px-4 pt-5 pb-2 sm:gap-y-7 sm:px-8 sm:pt-10 sm:pb-8 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-12 @5xl:grid-cols-[1.15fr_1fr_0.9fr] ${isOpen ? "zine-offset-blue" : "zine-offset"}`}
      id={courseAnchorId(course)}
    >
      <Tape
        className={`-top-3 left-1/2 -translate-x-1/2 -rotate-3 ${isOpen ? "" : "zine-tape--pink"}`}
      />
      <CourseWhat course={course} locale={props.locale} />
      <CourseWhen course={course} locale={props.locale} />
      <CourseBooking course={course} locale={props.locale} />
    </article>
  );
}

/** Kind and status, title, the pitch, the start date and the weeks as a punch card. */
function CourseWhat(props: ZineCourseCardProps) {
  const course = props.course;
  const isOpen = course.status === "open";
  return (
    <div className="@2xl:row-span-2 @5xl:row-span-1">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3">
        <span className="border-2 border-(--zine-blue) px-1.5 py-0.5 font-display text-base leading-none sm:px-2 text-(--zine-blue) uppercase sm:text-lg">
          {courseKindLabel(course.kind)}
        </span>
        {isOpen ? (
          <span className="zine-marker flex items-center gap-1.5 text-[1.05rem] leading-none sm:text-lg">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-(--zine-pink)" />
            {courseStatusLabel(course.status)}
          </span>
        ) : (
          <span className="zine-stamp -rotate-3 bg-(--zine-pink-soft) px-2.5 py-0.5 font-display text-xl leading-none tracking-wide text-(--zine-blue) uppercase sm:text-3xl">
            {courseStatusLabel(course.status)}
          </span>
        )}
      </p>
      <h3 className="mt-2 font-display text-[2rem] leading-[0.9] text-(--zine-blue) uppercase sm:mt-4 sm:text-5xl sm:leading-[0.88]">
        {localized(course.title, props.locale)}
      </h3>
      <p className="mt-1.5 max-w-prose text-[0.9375rem] leading-snug text-pretty sm:mt-4 sm:text-[1.0625rem] sm:leading-relaxed">
        {localized(course.summary, props.locale)}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-5 sm:gap-x-4">
        <p className="font-display text-xl leading-none uppercase sm:text-2xl">
          <span className="zine-highlight">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
        </p>
        <div className="flex items-center gap-2.5">
          <p className="text-[0.9375rem] font-semibold sm:text-[1.0625rem]">
            {m.course_weeks({ weeks: course.weeks })}
          </p>
          <ol aria-hidden="true" className="hidden max-w-40 flex-wrap gap-1 sm:flex">
            {Array.from({ length: course.weeks }, (_, week) => (
              <li
                className={`size-3.5 rounded-full border-2 border-(--zine-blue) ${week === 0 ? "bg-(--zine-pink)" : "bg-(--zine-card)"}`}
                key={week}
              />
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** The session days (day, time and note on a line where they fit) and where to go. */
function CourseWhen(props: ZineCourseCardProps) {
  const course = props.course;
  return (
    <div>
      <h4 className="sr-only">{m.course_when()}</h4>
      <ul className="border-y-2 border-(--zine-blue) divide-y-2 divide-dashed divide-(--zine-blue)/30">
        {course.sessions.map((session) => (
          <li
            className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1 sm:block sm:py-3"
            key={session.id}
          >
            <p className="flex flex-wrap items-baseline gap-x-2.5 font-display leading-[0.95] uppercase sm:gap-x-4">
              <span className="text-[1.45rem] text-(--zine-blue) sm:text-[2.5rem]">
                {weekdayPlural(session.weekday)}
              </span>
              <span className="text-[1.3rem] sm:text-[1.9rem]">{sessionTime(session)}</span>
            </p>
            {session.note ? (
              <p className="zine-marker text-[1.05rem] leading-tight sm:mt-1.5 sm:text-xl sm:leading-snug">
                <span className="zine-highlight">{localized(session.note, props.locale)}</span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <h4 className="sr-only">{m.course_where()}</h4>
      <address className="not-italic sm:mt-4">
        <a
          className="group flex min-h-11 items-center gap-2.5 sm:gap-3"
          href={googleMapsUrl(course.venue)}
          rel="noopener"
          target="_blank"
        >
          <ZinePin className="h-6 w-4.5 shrink-0 text-(--zine-pink) sm:h-8 sm:w-6" />
          <span className="text-[0.9375rem] leading-snug decoration-(--zine-pink) decoration-wavy underline-offset-4 group-hover:underline sm:text-[1.0625rem]">
            <span className="font-bold max-sm:after:mr-1 max-sm:after:font-normal max-sm:after:content-[',']">
              {course.venue.name}
            </span>
            <br className="max-sm:hidden" />
            {course.venue.address}
            <span className="before:mr-1 before:content-[',']">{course.venue.city}</span>
          </span>
        </a>
      </address>
    </div>
  );
}

/** Ticket-stub prices, the booking button (or the waitlist), the calendar note. */
function CourseBooking(props: ZineCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";
  return (
    <div className="mt-auto @2xl:mt-0">
      <h4
        className={
          course.prices.length > 1
            ? "zine-marker text-lg leading-none text-(--zine-blue) sm:text-xl sm:leading-normal"
            : "sr-only"
        }
      >
        {course.prices.length > 1 ? m.design_zine_pick_how_often() : m.course_price_label()}
      </h4>
      <ul className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] sm:gap-2.5">
        {course.prices.map((price) => (
          <li
            className={`zine-ticket px-3 py-1.5 text-center only:col-span-2 max-sm:only:flex max-sm:only:items-baseline max-sm:only:justify-center max-sm:only:gap-3 max-sm:only:py-2.5 sm:px-4 sm:py-3 ${isOpen ? "bg-(--zine-blue) text-(--zine-paper)" : "bg-(--zine-pink-soft) text-(--zine-ink)"}`}
            key={price.sessionsPerWeek}
          >
            <span className="block text-[0.9375rem] leading-tight font-semibold">
              {sessionsPerWeekLabel(price.sessionsPerWeek)}
            </span>
            <span className="block font-display text-[1.6rem] leading-none whitespace-nowrap sm:mt-1 sm:text-[2rem]">
              {priceLabel(price.amountSek, props.locale)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 sm:mt-6">
        {isOpen ? (
          <BookLink
            ariaLabel={m.design_zine_book_course({ course: title })}
            className="zine-offset-blue flex min-h-12 w-full items-center justify-center gap-3 bg-(--zine-pink) px-6 font-display text-[1.75rem] text-(--zine-ink) uppercase sm:min-h-14 sm:text-[2rem] transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[2px_2px_0_var(--zine-blue)]"
            course={course}
          >
            {m.course_book()}
            <ZineArrowRight className="h-5 w-8" />
          </BookLink>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_zine_waitlist_course({ course: title })}
            className="zine-marker flex min-h-12 w-full items-center justify-center border-[3px] border-dashed border-(--zine-blue) bg-(--zine-card) px-4 text-center text-xl text-(--zine-blue) hover:bg-(--zine-yellow-soft)"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="zine-calendar zine-marker mt-1 text-lg sm:mt-3"
          course={course}
          locale={props.locale}
        />
      </div>
    </div>
  );
}
