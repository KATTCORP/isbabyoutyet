import type { PublicCourse, PublicCourseStatus } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { PinIcon, TabHook } from "@/components/designs/wraps/wraps-ui";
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

type WrapsCourseTagProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** Open is a butter label, full a warm stitched patch, finished a quiet one. */
const statusPatch = {
  closed: "wraps-patch wraps-patch--quiet",
  full: "wraps-patch",
  open: "wraps-patch wraps-patch--butter",
} as const satisfies Record<PublicCourseStatus, string>;

const kindBand = {
  mammatraning: "wraps-band",
  tjejtraning: "wraps-band wraps-band--butter",
} as const satisfies Record<PublicCourse["kind"], string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course as a cloth tag: stitched hem, the kind on a side label sewn
 * into the seam, weekday and time in the display face, prices, and a velcro
 * tab to book.
 */
export function WrapsCourseTag(props: WrapsCourseTagProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);

  return (
    <article className={`wraps-tag wraps-course wraps-course--${course.kind}`}>
      <p className={`wraps-label wraps-course__kind ${kindBand[course.kind]}`}>
        {courseKindLabel(course.kind)}
      </p>
      <p className={`wraps-course__status ${statusPatch[course.status]}`}>
        {courseStatusLabel(course.status)}
      </p>

      <div className="grid gap-x-8 gap-y-7 px-6 pt-20 pb-8 sm:px-10 lg:grid-cols-[1.05fr_0.9fr_1fr] lg:pb-10">
        <div>
          <h3 className="wraps-display text-[clamp(2.6rem,11vw,3.5rem)] text-(--wr-berry)">
            {title}
          </h3>
          <p className="mt-4">{localized(course.summary, props.locale)}</p>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="wraps-display text-[1.75rem] text-(--wr-plum)">
              {m.course_starts({ date: courseStartDate(course, props.locale) })}
            </span>
            <span className="rounded-full bg-(--wr-blush) px-3 py-0.5 text-base font-semibold text-(--wr-plum)">
              {m.course_weeks({ weeks: course.weeks })}
            </span>
          </p>
          <h4 className="sr-only">{m.course_where()}</h4>
          <a
            aria-label={m.design_wraps_open_map({
              address: course.venue.address,
              venue: course.venue.name,
            })}
            className="group mt-4 inline-flex min-h-11 items-center gap-2.5 rounded-lg"
            href={googleMapsUrl(course.venue)}
            rel="noopener"
            target="_blank"
          >
            <PinIcon className="size-6 shrink-0 text-(--wr-berry)" />
            <span className="wraps-link leading-snug group-hover:text-(--wr-berry)">
              {course.venue.name}, {course.venue.address}, {course.venue.city}
            </span>
          </a>
        </div>

        <div className="lg:border-l-2 lg:border-dashed lg:border-(--wr-berry)/30 lg:pl-8">
          <h4 className="sr-only">{m.course_when()}</h4>
          <ul className="wraps-seamed grid">
            {course.sessions.map((session) => (
              <li className="py-4 first:pt-0 last:pb-0" key={session.id}>
                <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="wraps-display wraps-weekday">
                    {weekdayPlural(session.weekday)}
                  </span>
                  <span className="wraps-time">{sessionTime(session)}</span>
                </p>
                {session.note ? (
                  <p className="wraps-stitch-mark mt-2 text-base leading-snug text-(--wr-muted)">
                    {localized(session.note, props.locale)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-5 lg:border-l-2 lg:border-dashed lg:border-(--wr-berry)/30 lg:pl-8">
          <div>
            <h4 className="sr-only">{m.course_price_label()}</h4>
            <ul className="grid gap-2.5">
              {course.prices.map((price) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-3"
                  key={price.sessionsPerWeek}
                >
                  <span className="font-semibold">
                    {sessionsPerWeekLabel(price.sessionsPerWeek)}
                  </span>
                  <span className="wraps-price">{priceLabel(price.amountSek, props.locale)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto grid gap-2">
            {course.status === "open" ? (
              <BookLink
                ariaLabel={m.design_wraps_book_course({ course: title })}
                className="wraps-tab w-full"
                course={course}
              >
                {m.course_book()}
                <TabHook />
              </BookLink>
            ) : null}
            {course.status === "full" ? (
              <a
                aria-label={m.design_wraps_waitlist_course({ course: title })}
                className="wraps-tab wraps-tab--soft w-full text-[1.3rem]"
                href={waitlistHref(title)}
              >
                {m.course_join_waitlist()}
                <TabHook />
              </a>
            ) : null}
            <AddToCalendar className="wraps-calendar" course={course} locale={props.locale} />
          </div>
        </div>
      </div>
    </article>
  );
}
