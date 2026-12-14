import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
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

function bookingHref(slug: string) {
  return `#book-${slug}`;
}

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/** One course as a schedule note pinned to the club board. */
export function ZineCourseCard(props: ZineCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";

  return (
    <article
      className={`zine-grid-paper relative flex h-full flex-col px-5 pt-9 pb-6 sm:px-6 ${isOpen ? "zine-offset-blue" : "zine-offset"}`}
    >
      <Tape className="-top-3 left-1/2 -translate-x-1/2 -rotate-3" />

      <div className="flex flex-wrap items-center gap-2">
        <p className="zine-mono border-2 border-(--zine-blue) px-2 py-0.5 text-xs font-bold tracking-wider text-(--zine-blue) uppercase">
          {courseKindLabel(course.kind)}
        </p>
        {isOpen ? (
          <p className="zine-mono rounded-full bg-(--zine-pink) px-2.5 py-0.5 text-xs font-bold text-(--zine-ink)">
            {courseStatusLabel(course.status)}
          </p>
        ) : null}
      </div>

      <h3 className="mt-4 font-display text-4xl leading-[0.9] text-(--zine-blue) uppercase sm:text-[2.6rem]">
        {title}
      </h3>
      {isOpen ? null : (
        <p className="zine-stamp mt-3 -rotate-6 self-start bg-(--zine-pink-soft) px-3 py-0.5 font-display text-3xl tracking-wide text-(--zine-blue) uppercase">
          {courseStatusLabel(course.status)}
        </p>
      )}

      <p className="mt-3 text-[0.95rem] leading-relaxed">
        {localized(course.summary, props.locale)}
      </p>

      <p className="zine-mono mt-4 text-sm font-bold">
        {m.course_starts({ date: courseStartDate(course, props.locale) })}
      </p>

      <div className="mt-1 flex items-center gap-2">
        <p className="zine-mono text-sm">{m.course_weeks({ weeks: course.weeks })}</p>
        <ol aria-hidden="true" className="flex flex-wrap gap-1">
          {Array.from({ length: course.weeks }, (_, week) => (
            <li
              className={`size-3.5 rounded-full border-2 border-(--zine-blue) ${week === 0 ? "bg-(--zine-pink)" : ""}`}
              key={week}
            />
          ))}
        </ol>
      </div>

      <h4 className="zine-mono mt-5 text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
        {m.course_when()}
      </h4>
      <ul className="mt-1 divide-y-2 divide-dashed divide-(--zine-blue)/25">
        {course.sessions.map((session) => (
          <li className="py-2" key={session.id}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-display text-2xl uppercase">
                {weekdayPlural(session.weekday)}
              </span>
              <span className="zine-mono text-sm font-bold">{sessionTime(session)}</span>
            </p>
            {session.note ? (
              <p className="zine-marker mt-0.5 text-[0.95rem] leading-snug">
                <span className="zine-highlight">{localized(session.note, props.locale)}</span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <h4 className="zine-mono mt-4 text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
        {m.course_where()}
      </h4>
      <address className="mt-1 text-[0.95rem] not-italic">
        <a
          className="decoration-(--zine-pink) decoration-wavy underline-offset-4 hover:underline"
          href={googleMapsUrl(course.venue)}
          rel="noopener"
          target="_blank"
        >
          <span className="font-semibold">{course.venue.name}</span>
          <br />
          {course.venue.address}
          <br />
          {course.venue.city}
        </a>
      </address>

      <h4 className="zine-mono mt-5 text-xs font-bold tracking-widest text-(--zine-blue) uppercase">
        {m.course_price_label()}
      </h4>
      <ul className="mt-2 grid gap-2">
        {course.prices.map((price) => (
          <li
            className="zine-ticket flex items-center justify-between gap-3 bg-(--zine-blue) px-5 py-2.5 text-(--zine-paper)"
            key={price.sessionsPerWeek}
          >
            <span className="text-sm font-semibold">
              {sessionsPerWeekLabel(price.sessionsPerWeek)}
            </span>
            <span className="font-display text-2xl whitespace-nowrap">
              {priceLabel(price.amountSek, props.locale)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        {isOpen ? (
          <a
            aria-label={m.design_zine_book_course({ course: title })}
            className="zine-offset inline-flex min-h-12 w-full items-center justify-center bg-(--zine-blue) px-6 font-display text-3xl text-(--zine-paper) uppercase transition-[box-shadow,translate] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[3px_3px_0_var(--zine-pink)]"
            href={bookingHref(course.slug)}
          >
            {m.course_book()}
          </a>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_zine_waitlist_course({ course: title })}
            className="zine-marker inline-flex min-h-12 w-full items-center justify-center border-[3px] border-dashed border-(--zine-ink) px-4 text-center text-lg hover:bg-(--zine-pink-soft)"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="zine-marker mt-3 text-lg [&_a]:underline [&_a]:decoration-(--zine-pink) [&_a]:decoration-wavy [&_a]:underline-offset-4 [&_summary]:cursor-pointer [&_summary]:text-(--zine-blue) [&_ul]:mt-1 [&_ul]:grid [&_ul]:gap-1 [&_ul]:text-base"
          course={course}
          locale={props.locale}
        />
      </div>
    </article>
  );
}
