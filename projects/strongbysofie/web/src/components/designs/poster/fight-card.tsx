import type { PublicCourse } from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import { focusRing, Kicker } from "@/components/designs/poster/poster-ui";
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

/** Billing order: the first course headlines, the second is the co-main. */
function boutLabel(index: number) {
  if (index === 0) {
    return m.design_poster_bout_main();
  }
  if (index === 1) {
    return m.design_poster_bout_co_main();
  }
  return m.design_poster_bout_n({ number: index + 1 });
}

/** One course as a fight ticket: the bout on the left, a tear-off stub on the right. */
function CourseTicket(props: { course: PublicCourse; index: number; locale: Locale }) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const cheapest = course.status === "open" ? lowestPrice(course) : null;
  const titleId = `${course.slug}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className="poster-ticket grid scroll-mt-32 shadow-[10px_10px_0_var(--p-red-deep)] md:grid-cols-[1fr_18rem]"
      data-status={course.status}
      id={course.slug}
    >
      <div className="relative overflow-hidden bg-(--p-paper) text-(--p-ink)">
        <div
          aria-hidden="true"
          className="poster-halftone [--dot-opacity:0.18] [--dot:var(--p-red)]"
        />
        <div className="poster-ticket-body relative p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Kicker className="bg-(--p-ink) px-3 py-1 text-(--p-gold)">
              {boutLabel(props.index)}
            </Kicker>
            <p className="font-display text-xl text-(--p-red-deep) uppercase">
              {courseKindLabel(course.kind)}
            </p>
          </div>
          <h3
            className="mt-3 font-display text-[clamp(2.6rem,11vw,4.5rem)] leading-[0.85] uppercase"
            id={titleId}
          >
            {title}
          </h3>
          <p className="mt-4 max-w-2xl text-lg">{localized(course.summary, props.locale)}</p>

          <div className="mt-7 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
            <p className="grid size-36 -rotate-6 place-items-center rounded-full border-[6px] border-double border-(--p-red) p-4 text-center text-(--p-red-deep)">
              <span>
                <span className="poster-slab block text-xs leading-snug uppercase">
                  {m.course_starts({ date: courseStartDate(course, props.locale) })}
                </span>
                <span className="mt-1 block font-display text-2xl uppercase">
                  {m.course_weeks({ weeks: course.weeks })}
                </span>
              </span>
            </p>
            <dl className="grid gap-5">
              <div>
                <dt className="poster-slab text-xs tracking-[0.2em] text-(--p-red-deep) uppercase">
                  {m.course_when()}
                </dt>
                <dd>
                  <ul className="mt-1 grid gap-2">
                    {course.sessions.map((session) => (
                      <li key={session.id}>
                        <span className="font-display text-2xl uppercase">
                          {weekdayPlural(session.weekday)}
                        </span>{" "}
                        <span className="poster-slab text-sm">{sessionTime(session)}</span>
                        {session.note === null ? null : (
                          <span className="block text-sm font-semibold text-(--p-red-deep)">
                            {localized(session.note, props.locale)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt className="poster-slab text-xs tracking-[0.2em] text-(--p-red-deep) uppercase">
                  {m.course_where()}
                </dt>
                <dd className="mt-1">
                  <span className="font-display text-2xl uppercase">{course.venue.name}</span>
                  <a
                    className={`block text-sm font-semibold underline decoration-2 underline-offset-4 hover:text-(--p-red-deep) ${focusRing}`}
                    href={googleMapsUrl(course.venue)}
                    rel="noopener"
                    target="_blank"
                  >
                    {course.venue.address}, {course.venue.city}
                  </a>
                </dd>
              </div>
            </dl>
          </div>
        </div>
        {course.status === "open" ? null : (
          <p className="poster-stamp pointer-events-none absolute top-3 right-3 bg-(--p-paper)/85 px-3 py-1 font-display text-[clamp(1.75rem,7vw,3rem)] md:top-auto md:right-20 md:bottom-12 leading-none whitespace-nowrap text-(--p-red) uppercase">
            {courseStatusLabel(course.status)}
          </p>
        )}
      </div>

      <div className="poster-stub flex flex-col gap-5 bg-(--p-gold) p-6 text-(--p-ink) sm:p-7">
        {cheapest === null ? null : (
          <p className="poster-star absolute -top-12 right-4 grid size-24 place-items-center bg-(--p-red) p-4 text-center text-(--p-bone) md:-top-10 md:-right-8">
            <span className="poster-slab text-xs leading-tight uppercase">
              {m.design_poster_from({ price: priceLabel(cheapest, props.locale) })}
            </span>
          </p>
        )}
        <Kicker className="text-(--p-ink)/80">{m.design_poster_admit_one()}</Kicker>
        <div>
          <p className="font-display text-2xl uppercase">{m.course_price_label()}</p>
          <ul className="mt-2 grid gap-2">
            {course.prices.map((price) => (
              <li
                className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-(--p-ink)/40 pb-2"
                key={price.sessionsPerWeek}
              >
                <span className="text-sm font-semibold">
                  {sessionsPerWeekLabel(price.sessionsPerWeek)}
                </span>
                <span className="poster-slab text-xl whitespace-nowrap">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {course.status === "open" ? (
          <>
            <p className="text-sm font-bold tracking-wide uppercase">
              {courseStatusLabel(course.status)}
            </p>
            <a
              aria-label={m.design_poster_book_course({ course: title })}
              className={`mt-auto block -skew-x-12 bg-(--p-ink) px-5 py-3 text-center text-(--p-gold) shadow-[5px_5px_0_var(--p-red)] transition-transform hover:-translate-y-0.5 ${focusRing}`}
              href={`#book-${course.slug}`}
            >
              <span className="block skew-x-12 font-display text-3xl uppercase">
                {m.course_book()}
              </span>
            </a>
          </>
        ) : null}
        {course.status === "full" ? (
          <a
            className={`mt-auto block border-2 border-(--p-ink) px-4 py-3 text-center font-display text-xl uppercase transition-colors hover:bg-(--p-ink) hover:text-(--p-gold) ${focusRing}`}
            href={`mailto:${CONTACT_EMAIL}`}
          >
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar
          className="text-sm font-semibold [&_a]:underline [&_a]:decoration-2 [&_a]:underline-offset-4 [&_a:hover]:text-(--p-red-deep) [&_summary]:cursor-pointer [&_summary]:font-display [&_summary]:text-xl [&_summary]:uppercase [&_ul]:mt-2 [&_ul]:grid [&_ul]:gap-2"
          course={course}
          locale={props.locale}
        />
      </div>
    </article>
  );
}

/** The fight card: every course, billed in order. */
export function FightCard(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <section
      aria-labelledby="courses-title"
      className="relative scroll-mt-28 bg-(--p-ink-2) py-20 [--notch:var(--p-ink-2)] sm:py-28"
      id="courses"
    >
      <div aria-hidden="true" className="poster-stripes absolute inset-x-0 top-0 h-3" />
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2
          className="font-display text-[clamp(3rem,14vw,8rem)] leading-[0.85] uppercase"
          id="courses-title"
        >
          <span className="poster-print-red">{m.courses_title()}</span>
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-(--p-bone)/90">{m.courses_intro()}</p>

        {props.courses.length === 0 ? (
          <p className="mt-12 font-display text-3xl text-(--p-gold) uppercase">
            {m.courses_empty()}
          </p>
        ) : (
          <ol className="mt-16 grid gap-20">
            {props.courses.map((course, index) => (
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
