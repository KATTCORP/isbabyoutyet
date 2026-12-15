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

/** One course as a ticket: the bout on the left, a tear-off stub with prices on the right. */
function CourseTicket(props: { course: PublicCourse; index: number; locale: Locale }) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isOpen = course.status === "open";
  const cheapest = isOpen ? lowestPrice(course) : null;
  const titleId = `${course.slug}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="poster-ticket grid scroll-mt-24 md:grid-cols-[1fr_19rem]"
      data-status={course.status}
      id={course.slug}
    >
      <div className="poster-ticket-body relative bg-(--p-card) px-5 pt-6 pb-8 sm:p-8 md:pr-10">
        <div
          aria-hidden="true"
          className="poster-dots [--dot-at:100%_100%] [--dot:var(--p-blush)]"
        />
        <div className="relative">
          <div
            className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 ${cheapest === null ? "" : "max-md:pr-20"}`}
          >
            <Kicker className="bg-(--p-ink) px-3 py-1 text-(--p-gold)">
              {boutLabel(props.index)}
            </Kicker>
            <p className="font-display text-xl text-(--p-tomato-deep) uppercase">
              {courseKindLabel(course.kind)}
            </p>
          </div>
          <h3
            className="mt-3 font-display text-[clamp(2.5rem,11vw,4.25rem)] leading-[0.86] uppercase"
            id={titleId}
          >
            {title}
          </h3>
          <p className="poster-copy mt-4">{localized(course.summary, props.locale)}</p>

          {isOpen ? null : (
            <p className="mt-3 pr-1 text-right md:absolute md:right-0 md:bottom-2 md:mt-0 md:pr-0">
              <span className="poster-stamp poster-slab inline-block px-3 py-1.5 text-[clamp(1.5rem,7vw,2.25rem)] leading-none whitespace-nowrap text-(--p-tomato) uppercase">
                {courseStatusLabel(course.status)}
              </span>
            </p>
          )}

          <div className="mt-7 grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-6 sm:items-start sm:gap-x-7">
            <div className="col-span-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
              <p className={label}>{m.course_when()}</p>
              <ul className="mt-1.5 grid gap-3">
                {course.sessions.map((session) => (
                  <li key={session.id}>
                    <p className="flex flex-col gap-x-3 gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-baseline">
                      <span className="font-display text-[2.1rem] leading-none uppercase sm:text-[2.4rem]">
                        {weekdayPlural(session.weekday)}
                      </span>
                      <span className="poster-slab text-xl whitespace-nowrap text-(--p-tomato-deep) uppercase sm:text-2xl">
                        {sessionTime(session)}
                      </span>
                    </p>
                    {session.note === null ? null : (
                      <p className="mt-0.5 font-semibold text-(--p-muted)">
                        {localized(session.note, props.locale)}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <p className="grid size-[7.75rem] -rotate-6 place-items-center rounded-full border-[5px] border-double border-(--p-tomato) p-3 text-center text-(--p-tomato-deep) sm:col-start-1 sm:row-span-2 sm:row-start-1 sm:size-36">
              <span>
                <span className="block text-sm leading-[1.15] font-bold uppercase">
                  {m.course_starts({ date: courseStartDate(course, props.locale) })}
                </span>
                <span className="mt-1 block font-display text-2xl leading-none uppercase">
                  {m.course_weeks({ weeks: course.weeks })}
                </span>
              </span>
            </p>

            <div className="sm:col-start-2 sm:row-start-2">
              <p className={label}>{m.course_where()}</p>
              <p className="mt-1 font-display text-2xl leading-none uppercase">
                {course.venue.name}
              </p>
              <a
                className={`poster-link inline-block py-2.5 ${focusRing}`}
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
        className={`poster-stub poster-grain flex flex-col gap-5 px-5 pt-7 pb-6 sm:p-7 ${isOpen ? "bg-(--p-gold)" : "bg-(--p-blush)"}`}
      >
        <Kicker className="flex items-center gap-2">
          <Star className="size-3 bg-(--p-ink)" />
          {m.design_poster_admit_one()}
        </Kicker>
        <div>
          <p className="font-display text-2xl leading-none uppercase">{m.course_price_label()}</p>
          <ul className="mt-2 grid">
            {course.prices.map((price) => (
              <li
                className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-(--p-ink)/40 py-2"
                key={price.sessionsPerWeek}
              >
                <span className="font-semibold">{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                <span className="poster-slab text-[1.4rem] whitespace-nowrap">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="flex items-center gap-2 font-bold">
          <span
            aria-hidden="true"
            className={`size-3 flex-none rounded-full ring-2 ring-(--p-ink) ${isOpen ? "bg-(--p-card)" : "bg-(--p-ink)"}`}
          />
          {courseStatusLabel(course.status)}
        </p>
        <div className="mt-auto grid gap-3">
          {isOpen ? (
            <BookLink
              ariaLabel={m.design_poster_book_course({ course: title })}
              className={`grid min-h-14 -skew-x-6 place-items-center rounded-sm bg-(--p-ink) px-5 py-2 text-(--p-gold) shadow-[5px_5px_0_var(--p-tomato)] transition-transform hover:-translate-y-0.5 ${focusRing}`}
              course={course}
            >
              <span className="block skew-x-6 font-display text-[2rem] leading-none uppercase">
                {m.course_book()}
              </span>
            </BookLink>
          ) : null}
          {course.status === "full" ? (
            <a
              className={`grid min-h-14 place-items-center rounded-sm border-[3px] border-(--p-ink) bg-(--p-card) px-4 py-2 text-center font-display text-2xl leading-none uppercase transition-colors hover:bg-(--p-ink) hover:text-(--p-card) ${focusRing}`}
              href={`mailto:${CONTACT_EMAIL}`}
            >
              {m.course_join_waitlist()}
            </a>
          ) : null}
          <AddToCalendar className="poster-calendar" course={course} locale={props.locale} />
        </div>
      </div>

      {cheapest === null ? null : (
        <p className="poster-burst absolute -top-7 -right-2 grid size-[6.5rem] rotate-6 place-items-center bg-(--p-tomato) p-5 text-center text-(--p-card) md:-top-9 md:-right-4 md:size-28 xl:-right-8">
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
