import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { focusRing, Kicker, Star } from "@/components/designs/poster/poster-ui";
import {
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  localized,
  lowestPrice,
  priceLabel,
  sessionsPerWeekLabel,
  sessionTime,
  weekdayPlural,
} from "@/lib/course-format";
import { googleMapsUrl } from "@/lib/maps";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Billing order: the first course headlines, the rest are numbered bouts. */
function boutLabel(index: number) {
  return index === 0 ? m.design_poster_bout_main() : m.design_poster_bout_n({ number: index + 1 });
}

/** Bookable courses top the bill; within each group the order stays as given. */
function billingOrder(courses: ReadonlyArray<PublicCourse>) {
  return [
    ...courses.filter((course) => course.status === "open"),
    ...courses.filter((course) => course.status !== "open"),
  ];
}

const label = "text-xs font-bold tracking-[0.16em] text-(--p-tomato-deep) uppercase";

/** A course that can't be booked gets its status as a rubber stamp. */
function StatusMark(props: { course: PublicCourse }) {
  if (props.course.status === "open") {
    return (
      <p className="flex items-center gap-2 text-[0.9375rem] leading-tight font-bold sm:text-base">
        <span
          aria-hidden="true"
          className="size-3 flex-none rounded-full bg-(--p-card) ring-2 ring-(--p-ink)"
        />
        {courseStatusLabel(props.course.status)}
      </p>
    );
  }
  return (
    <p className="poster-stamp poster-slab px-2.5 py-1 text-[1.25rem] max-sm:mt-1 max-sm:mb-2.5 leading-none whitespace-nowrap text-(--p-tomato) uppercase sm:text-[1.6rem]">
      {courseStatusLabel(props.course.status)}
    </p>
  );
}

/**
 * One course as a ticket: the bout on the left, a tear-off stub with prices
 * on the right (underneath on a phone).
 *
 * On a phone the whole ticket fits one screen, so everything about the course
 * is in view when a booking link lands on it: the start date as a small date
 * stamp, each session on one line, prices side by side. From `sm` up it gets
 * its room back (the round date stamp, the price burst, big type).
 */
function CourseTicket(props: { course: PublicCourse; index: number; locale: Locale }) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";
  const cheapest = isOpen ? lowestPrice(course) : null;
  const titleId = `${course.slug}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="poster-ticket grid scroll-mt-3 md:grid-cols-[1fr_19rem] lg:scroll-mt-24"
      data-status={course.status}
      id={`book-${course.slug}`}
    >
      <div className="poster-ticket-body relative bg-(--p-card) px-4 pt-3 pb-1.5 sm:p-8 md:pr-10">
        <div
          aria-hidden="true"
          className="poster-dots [--dot-at:100%_100%] [--dot:var(--p-blush)]"
        />
        <div className="relative">
          <div
            className={`flex flex-wrap items-center gap-x-2.5 gap-y-1.5 sm:gap-x-3 ${cheapest === null ? "" : "sm:max-md:pr-20"}`}
          >
            <Kicker className="bg-(--p-ink) px-2 py-0.5 text-(--p-gold) sm:px-3 sm:py-1">
              {boutLabel(props.index)}
            </Kicker>
            <p className="font-display text-lg leading-none text-(--p-tomato-deep) uppercase sm:text-xl sm:leading-normal">
              {courseKindLabel(course.kind)}
            </p>
          </div>
          <h3
            className="mt-2 font-display text-[2rem] leading-[0.9] uppercase sm:mt-3 sm:text-[clamp(2.5rem,11vw,4.25rem)] sm:leading-[0.86]"
            id={titleId}
          >
            {title}
          </h3>
          <p className="poster-copy mt-1.5 sm:mt-4">{localized(course.summary, props.locale)}</p>

          <div className="mt-2 grid justify-items-start gap-y-1.5 sm:mt-7 sm:grid-cols-[auto_1fr] sm:items-start sm:justify-items-stretch sm:gap-x-7 sm:gap-y-6">
            <div className="sm:col-start-2 sm:row-start-1">
              <p className={`${label} max-sm:sr-only`}>{m.course_when()}</p>
              <ul className="grid gap-1.5 sm:mt-1.5 sm:gap-3">
                {course.sessions.map((session) => (
                  <li
                    className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 sm:block"
                    key={session.id}
                  >
                    <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 sm:gap-x-3">
                      <span className="font-display text-[1.6rem] leading-none uppercase sm:text-[2.4rem]">
                        {weekdayPlural(session.weekday)}
                      </span>
                      <span className="poster-slab text-[1.05rem] leading-tight whitespace-nowrap text-(--p-tomato-deep) uppercase sm:text-2xl">
                        {sessionTime(session)}
                      </span>
                    </p>
                    {session.note === null ? null : (
                      <p className="text-[0.9375rem] leading-snug font-semibold text-(--p-muted) sm:mt-0.5 sm:text-base sm:leading-normal">
                        {localized(session.note, props.locale)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <p className="-rotate-1 rounded-sm border-[3px] border-double border-(--p-tomato) px-2 py-1 text-(--p-tomato-deep) max-sm:order-first sm:col-start-1 sm:row-span-2 sm:row-start-1 sm:grid sm:size-36 sm:-rotate-6 sm:place-items-center sm:rounded-full sm:border-[5px] sm:p-3 sm:text-center">
              <span className="flex flex-wrap items-baseline gap-x-2 sm:block">
                <span className="text-[0.9375rem] leading-tight font-bold uppercase sm:block sm:text-sm sm:leading-[1.15]">
                  {m.course_starts({ date: courseStartDate(course, props.locale) })}
                </span>
                <span className="font-display text-xl leading-none uppercase sm:mt-1 sm:block sm:text-2xl">
                  {m.course_weeks({ weeks: course.weeks })}
                </span>
              </span>
            </p>

            <div className="flex flex-wrap items-baseline gap-x-2.5 max-sm:-my-1 sm:col-start-2 sm:row-start-2 sm:block">
              <p className={`${label} max-sm:sr-only`}>{m.course_where()}</p>
              <p className="font-display text-xl leading-none uppercase sm:mt-1 sm:text-2xl">
                {course.venue.name}
              </p>
              <a
                className={`poster-link inline-block py-2.5 max-sm:text-[0.9375rem] ${focusRing}`}
                href={googleMapsUrl(course.venue)}
                rel="noopener"
                target="_blank"
              >
                {course.venue.address}, {course.venue.city}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`poster-stub poster-grain flex flex-col gap-1.5 px-4 pt-2.5 pb-1 sm:gap-5 sm:p-7 ${isOpen ? "bg-(--p-gold)" : "bg-(--p-blush)"}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <Kicker className="flex items-center gap-2">
            <Star className="size-3 bg-(--p-ink)" />
            {m.design_poster_admit_one()}
          </Kicker>
          <StatusMark course={course} />
        </div>
        <div>
          <p className="font-display text-2xl leading-none uppercase max-sm:sr-only">
            {m.course_price_label()}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 sm:mt-2 sm:grid-cols-1">
            {course.prices.map((price) => (
              <li
                className="flex flex-col gap-x-3 border-b-2 border-dashed border-(--p-ink)/40 py-1 only:col-span-2 only:flex-row only:items-baseline only:justify-between sm:flex-row sm:items-baseline sm:justify-between sm:py-2"
                key={price.sessionsPerWeek}
              >
                <span className="leading-tight font-semibold max-sm:text-[0.9375rem]">
                  {sessionsPerWeekLabel(price.sessionsPerWeek)}
                </span>
                <span className="poster-slab text-[1.3rem] leading-tight whitespace-nowrap sm:text-[1.4rem] sm:leading-normal">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-auto grid gap-1 max-sm:pt-1 sm:gap-3">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_poster_book_course({ course: title })}
              className={`grid min-h-12 -skew-x-6 place-items-center rounded-sm bg-(--p-ink) px-5 py-2 text-(--p-gold) shadow-[5px_5px_0_var(--p-tomato)] transition-transform hover:-translate-y-0.5 sm:min-h-14 ${focusRing}`}
              course={course}
            >
              <span className="block skew-x-6 font-display text-[1.75rem] leading-none uppercase sm:text-[2rem]">
                {m.course_book()}
              </span>
            </BookLink>
          ) : null}
          {course.status === "full" ? (
            <a
              className={`grid min-h-12 place-items-center rounded-sm border-[3px] border-(--p-ink) bg-(--p-card) px-4 py-2 text-center font-display text-xl leading-none uppercase transition-colors hover:bg-(--p-ink) hover:text-(--p-card) sm:min-h-14 sm:text-2xl ${focusRing}`}
              href={`mailto:${CONTACT_EMAIL}`}
            >
              {m.course_join_waitlist()}
            </a>
          ) : null}
          <AddToCalendar className="poster-calendar" course={course} locale={props.locale} />
        </div>
      </div>

      {cheapest === null ? null : (
        <p className="poster-burst absolute -top-7 -right-2 grid size-[6.5rem] rotate-6 place-items-center bg-(--p-tomato) p-5 text-center text-(--p-card) max-sm:hidden md:-top-9 md:-right-4 md:size-28 xl:-right-8">
          <span className="poster-slab text-[0.9375rem] leading-[1.1] uppercase md:text-base">
            {m.design_poster_from({ price: priceLabel(cheapest, props.locale) })}
          </span>
        </p>
      )}
    </article>
  );
}

/** The fight card: every course, billed in order. */
export function FightCard(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <section
      aria-labelledby="courses-title"
      className="poster-grain relative scroll-mt-16 bg-(--p-paper-2) pt-20 pb-24 sm:pt-28 sm:pb-32"
      id="courses"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
          <h2
            className="poster-print font-display text-[clamp(3.2rem,15vw,8rem)] leading-[0.84] uppercase lg:max-w-[9ch]"
            id="courses-title"
          >
            {m.courses_title()}
          </h2>
          <p className="poster-copy mt-5 lg:mt-0 lg:max-w-md lg:pb-2">{m.courses_intro()}</p>
        </div>

        {props.courses.length === 0 ? (
          <p className="mt-12 max-w-2xl font-display text-3xl text-(--p-tomato-deep) uppercase">
            {m.courses_empty()}
          </p>
        ) : (
          <ol className="mt-16 grid gap-16 sm:gap-20">
            {billingOrder(props.courses).map((course, index) => (
              <li key={course.id}>
                <CourseTicket course={course} index={index} locale={props.locale} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
