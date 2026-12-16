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
  mammatraning: "wraps-band wraps-band--rose",
  tjejtraning: "wraps-band",
} as const satisfies Record<PublicCourse["kind"], string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/**
 * One course as a cloth tag: stitched hem, the kind on a side label sewn
 * into the seam, weekday and time in the display face, prices, and a velcro
 * tab to book. On a phone it is set tight enough that the whole tag fits one
 * screen; from a tablet up it gets its room back. A quick-book tab in the
 * hero lands here, on the tag's `book-…` id.
 */
export function WrapsCourseTag(props: WrapsCourseTagProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);

  return (
    <article
      className={`wraps-tag wraps-course wraps-course--${course.kind}`}
      id={`book-${course.slug}`}
    >
      <p className={`wraps-label wraps-course__kind ${kindBand[course.kind]}`}>
        {courseKindLabel(course.kind)}
      </p>
      <p className={`wraps-course__status ${statusPatch[course.status]}`}>
        {courseStatusLabel(course.status)}
      </p>

      <div className="grid gap-x-8 gap-y-3 px-[1.15rem] pt-8 pb-3 sm:gap-y-7 sm:px-10 sm:pt-20 sm:pb-8 lg:grid-cols-[1.05fr_0.9fr_1fr] lg:pb-10">
        <div>
          <h3 className="wraps-display wraps-course__title text-(--wr-berry)">{title}</h3>
          <p className="wraps-course__summary mt-1.5 sm:mt-4">
            {localized(course.summary, props.locale)}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:mt-5 sm:gap-x-3 sm:gap-y-2">
            <span className="wraps-display text-[clamp(1.2rem,5.8vw,1.4rem)] text-(--wr-plum) sm:text-[1.75rem]">
              {m.course_starts({ date: courseStartDate(course, props.locale) })}
            </span>
            <span className="rounded-full bg-(--wr-blush) px-2.5 py-0.5 text-[0.9375rem] leading-normal font-semibold text-(--wr-plum) sm:px-3 sm:text-base">
              {m.course_weeks({ weeks: course.weeks })}
            </span>
          </p>
          <h4 className="sr-only">{m.course_where()}</h4>
          <a
            aria-label={m.design_wraps_open_map({
              address: course.venue.address,
              venue: course.venue.name,
            })}
            className="group -mt-1 -mb-2 inline-flex min-h-11 items-center gap-2 rounded-lg text-base sm:mt-4 sm:mb-0 sm:gap-2.5 sm:text-[length:inherit]"
            href={googleMapsUrl(course.venue)}
            rel="noopener"
            target="_blank"
          >
            <PinIcon className="size-5 shrink-0 text-(--wr-berry) sm:size-6" />
            <span className="wraps-link leading-snug group-hover:text-(--wr-berry)">
              {course.venue.name}, {course.venue.address}, {course.venue.city}
            </span>
          </a>
        </div>

        <div className="max-sm:border-t-2 max-sm:border-dashed max-sm:border-(--wr-berry)/30 max-sm:pt-2.5 lg:border-l-2 lg:border-dashed lg:border-(--wr-berry)/30 lg:pl-8">
          <h4 className="sr-only">{m.course_when()}</h4>
          <ul className="wraps-seamed grid">
            {course.sessions.map((session) => (
              <li className="py-2 first:pt-0 last:pb-0 sm:py-4" key={session.id}>
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:gap-x-4">
                  <span className="wraps-display wraps-weekday">
                    {weekdayPlural(session.weekday)}
                  </span>
                  <span className="wraps-time">{sessionTime(session)}</span>
                </p>
                {session.note ? (
                  <p className="wraps-stitch-mark mt-1 text-[0.9375rem] leading-snug text-(--wr-muted) sm:mt-2 sm:text-base">
                    {localized(session.note, props.locale)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 max-sm:border-t-2 max-sm:border-dashed max-sm:border-(--wr-berry)/30 max-sm:pt-2.5 sm:gap-5 lg:border-l-2 lg:border-dashed lg:border-(--wr-berry)/30 lg:pl-8">
          <div>
            <h4 className="sr-only">{m.course_price_label()}</h4>
            <ul className="grid grid-cols-2 gap-x-4 sm:grid-cols-1 sm:gap-2.5">
              {course.prices.map((price) => (
                <li
                  className="flex flex-col gap-x-3 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between"
                  key={price.sessionsPerWeek}
                >
                  <span className="text-[0.9375rem] leading-snug font-semibold sm:text-[length:inherit] sm:leading-[inherit]">
                    {sessionsPerWeekLabel(price.sessionsPerWeek)}
                  </span>
                  <span className="wraps-price">{priceLabel(price.amountSek, props.locale)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto grid gap-0.5 sm:gap-2">
            {course.status === "open" ? (
              <BookLink
                ariaLabel={m.design_wraps_book_course({ course: title })}
                className="wraps-tab wraps-course__book w-full"
                course={course}
              >
                {m.course_book()}
                <TabHook />
              </BookLink>
            ) : null}
            {course.status === "full" ? (
              <a
                aria-label={m.design_wraps_waitlist_course({ course: title })}
                className="wraps-tab wraps-tab--soft wraps-course__book w-full text-[1.3rem]"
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
