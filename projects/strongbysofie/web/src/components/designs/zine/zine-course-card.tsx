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
 */
export function ZineCourseCard(props: ZineCourseCardProps) {
  const course = props.course;
  const isOpen = course.status === "open";
  return (
    <article
      className={`zine-grid-paper relative flex h-full flex-col gap-y-7 px-5 pt-10 pb-6 sm:px-8 sm:pb-8 @2xl:grid @2xl:grid-cols-2 @2xl:gap-x-12 @5xl:grid-cols-[1.15fr_1fr_0.9fr] ${isOpen ? "zine-offset-blue" : "zine-offset"}`}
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

/** Kind, title, status, the pitch, the start date and the weeks as a punch card. */
function CourseWhat(props: ZineCourseCardProps) {
  const course = props.course;
  const isOpen = course.status === "open";
  return (
    <div className="@2xl:row-span-2 @5xl:row-span-1">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="border-2 border-(--zine-blue) px-2 py-0.5 font-display text-lg leading-none text-(--zine-blue) uppercase">
          {courseKindLabel(course.kind)}
        </span>
        {isOpen ? (
          <span className="zine-marker flex items-center gap-1.5 text-lg leading-none">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-(--zine-pink)" />
            {courseStatusLabel(course.status)}
          </span>
        ) : null}
      </p>
      <h3 className="mt-4 font-display text-[2.75rem] leading-[0.88] text-(--zine-blue) uppercase sm:text-5xl">
        {localized(course.title, props.locale)}
      </h3>
      {isOpen ? null : (
        <p className="zine-stamp mt-3 w-fit -rotate-6 bg-(--zine-pink-soft) px-3 py-0.5 font-display text-3xl tracking-wide text-(--zine-blue) uppercase">
          {courseStatusLabel(course.status)}
        </p>
      )}
      <p className="mt-4 max-w-prose leading-relaxed">{localized(course.summary, props.locale)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-display text-2xl leading-none uppercase">
          <span className="zine-highlight">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
        </p>
        <div className="flex items-center gap-2.5">
          <p className="font-semibold">{m.course_weeks({ weeks: course.weeks })}</p>
          <ol aria-hidden="true" className="flex max-w-40 flex-wrap gap-1">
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

/** The session days, as big as the title, and where to go. */
function CourseWhen(props: ZineCourseCardProps) {
  const course = props.course;
  return (
    <div>
      <h4 className="sr-only">{m.course_when()}</h4>
      <ul className="border-y-2 border-(--zine-blue) divide-y-2 divide-dashed divide-(--zine-blue)/30">
        {course.sessions.map((session) => (
          <li className="py-3" key={session.id}>
            <p className="flex flex-wrap items-baseline gap-x-4 font-display leading-[0.95] uppercase">
              <span className="text-[2.5rem] text-(--zine-blue)">
                {weekdayPlural(session.weekday)}
              </span>
              <span className="text-[1.9rem]">{sessionTime(session)}</span>
            </p>
            {session.note ? (
              <p className="zine-marker mt-1.5 text-xl leading-snug">
                <span className="zine-highlight">{localized(session.note, props.locale)}</span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <h4 className="sr-only">{m.course_where()}</h4>
      <address className="mt-4 not-italic">
        <a
          className="group flex min-h-11 items-center gap-3"
          href={googleMapsUrl(course.venue)}
          rel="noopener"
          target="_blank"
        >
          <ZinePin className="h-8 w-6 shrink-0 text-(--zine-pink)" />
          <span className="leading-snug decoration-(--zine-pink) decoration-wavy underline-offset-4 group-hover:underline">
            <span className="font-bold">{course.venue.name}</span>
            <br />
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
        className={course.prices.length > 1 ? "zine-marker text-xl text-(--zine-blue)" : "sr-only"}
      >
        {course.prices.length > 1 ? m.design_zine_pick_how_often() : m.course_price_label()}
      </h4>
      <ul className="mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2.5">
        {course.prices.map((price) => (
          <li
            className={`zine-ticket px-4 py-3 text-center ${isOpen ? "bg-(--zine-blue) text-(--zine-paper)" : "bg-(--zine-pink-soft) text-(--zine-ink)"}`}
            key={price.sessionsPerWeek}
          >
            <span className="block text-[0.95rem] leading-tight font-semibold">
              {sessionsPerWeekLabel(price.sessionsPerWeek)}
            </span>
            <span className="mt-1 block font-display text-[2rem] leading-none whitespace-nowrap">
              {priceLabel(price.amountSek, props.locale)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {isOpen ? (
          <BookLink
            ariaLabel={m.design_zine_book_course({ course: title })}
            className="zine-offset-blue flex min-h-14 w-full items-center justify-center gap-3 bg-(--zine-pink) px-6 font-display text-[2rem] text-(--zine-ink) uppercase transition-[box-shadow,translate] hover:translate-x-1 hover:translate-y-1 hover:shadow-[2px_2px_0_var(--zine-blue)]"
            course={course}
          >
            {m.course_book()}
            <ZineArrowRight className="h-5 w-8" />
          </BookLink>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_zine_waitlist_course({ course: title })}
            className="zine-marker flex min-h-14 w-full items-center justify-center border-[3px] border-dashed border-(--zine-blue) bg-(--zine-card) px-4 text-center text-xl text-(--zine-blue) hover:bg-(--zine-yellow-soft)"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="zine-calendar zine-marker mt-3 text-lg"
          course={course}
          locale={props.locale}
        />
      </div>
    </div>
  );
}
