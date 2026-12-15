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
 * One course as a doorway: an arched colour field with the title and start,
 * then weekday and time in display serif, the place, the prices and the way
 * in. A full or finished course keeps its warmth but loses the colour and
 * the filled button.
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
        <p className="bloom-course__status">{courseStatusLabel(course.status)}</p>
        <p className="mt-5 text-lg font-extrabold">{courseKindLabel(course.kind)}</p>
        <h3 className="bloom-display mt-1 text-[clamp(2.5rem,10vw,3rem)] text-balance">{title}</h3>
        <p className="bloom-dots mt-4 text-lg leading-snug font-bold">
          <span className="inline-block">
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
          <span className="inline-block">{m.course_weeks({ weeks: course.weeks })}</span>
        </p>
      </header>

      <div className="bloom-course__body">
        <h4 className="sr-only">{m.course_when()}</h4>
        <ul className="bloom-course__sessions">
          {course.sessions.map((session) => (
            <li key={session.id}>
              <p className="bloom-display">
                <span className="text-[2.4rem] first-letter:uppercase">
                  {weekdayPlural(session.weekday)}
                </span>
                <span className="mt-1 text-[1.85rem] whitespace-nowrap tabular-nums">
                  {sessionTime(session)}
                </span>
              </p>
              {session.note ? (
                <p className="bloom-italic mt-1.5 text-lg leading-snug text-(--bloom-muted)">
                  {localized(session.note, props.locale)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        <p className="mt-5 text-lg leading-relaxed">{localized(course.summary, props.locale)}</p>

        <h4 className="bloom-course__label mt-6">{m.course_where()}</h4>
        <a
          aria-label={m.design_bloom_open_map_venue({
            address: course.venue.address,
            venue: course.venue.name,
          })}
          className="group mt-1 flex items-center justify-between gap-4"
          href={googleMapsUrl(course.venue)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <address className="text-lg leading-snug not-italic">
            <span className="font-extrabold">{course.venue.name}</span>
            <br />
            {course.venue.address}
            <br />
            {course.venue.city}
          </address>
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-(--bloom-oat) text-(--bloom-plum) transition-colors group-hover:bg-(--bloom-apricot) motion-reduce:transition-none">
            <BloomExternal className="size-6" />
          </span>
        </a>

        <h4 className="bloom-course__label mt-6">{m.course_price_label()}</h4>
        <ul className="mt-1">
          {course.prices.map((price) => (
            <li
              className="flex flex-wrap items-baseline justify-between gap-x-4"
              key={price.sessionsPerWeek}
            >
              <span className="text-lg font-bold">
                {sessionsPerWeekLabel(price.sessionsPerWeek)}
              </span>
              <span className="bloom-course__price bloom-display text-[2.1rem] leading-[1.2] whitespace-nowrap">
                {priceLabel(price.amountSek, props.locale)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-auto grid gap-2 pt-7">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_bloom_book_course({ course: title })}
              className="bloom-button bloom-button--plum min-h-16 w-full text-xl"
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
