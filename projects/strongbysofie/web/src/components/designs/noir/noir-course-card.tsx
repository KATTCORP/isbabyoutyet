import type { PublicCourse, PublicCourseSession } from "@strongbysofie/backend/src/courses";
import { Link } from "@tanstack/react-router";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { MapsLink, NoirIcon } from "@/components/designs/noir/noir-ui";
import {
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
  sessionsPerWeekLabel,
} from "@/lib/course-format";
import { isBookable, spotsLabel } from "@/lib/course-spots";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The page's own questions section, which a course on the home page links to. */
const FAQ_HREF = "#faq";

/**
 * Where a course's "Boka" leads: the booking form (the home page), the
 * card's own place on the page (the design proposal, which books nothing),
 * or nowhere (the admin's preview of a course being written, which has no
 * links at all).
 */
type NoirBookTarget = "anchor" | "form" | "preview";

type NoirCourseProps = {
  readonly book: NoirBookTarget;
  readonly course: PublicCourse;
  readonly locale: Locale;
};

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

type SessionAsideProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
  readonly session: PublicCourseSession;
};

/** Under a session day: the places left on it, then its note. */
function SessionAside(props: SessionAsideProps) {
  const spots = spotsLabel({
    session: props.session,
    spotsPerSession: props.course.spotsPerSession,
  });
  const note = props.session.note;
  if (spots === null && note === null) {
    return null;
  }
  return (
    <>
      {spots === null ? null : <span className="noir-course__spots block">{spots}</span>}
      {note === null ? null : (
        <span className="noir-ash block">{localized(note, props.locale)}</span>
      )}
    </>
  );
}

type NoirPricesProps = {
  readonly course: Pick<PublicCourse, "prices" | "weeks">;
  readonly locale: Locale;
};

/**
 * What a course costs: a round's price for each number of days a week, or
 * just the price of a single class, which isn't "once a week".
 */
export function NoirPrices(props: NoirPricesProps) {
  if (isSingleClass(props.course)) {
    return (
      <ul>
        {props.course.prices.map((price) => (
          <li className="font-semibold tabular-nums" key={price.sessionsPerWeek}>
            {priceLabel(price.amountSek, props.locale)}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul>
      {props.course.prices.map((price) => (
        <li className="flex items-baseline justify-between gap-4" key={price.sessionsPerWeek}>
          <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
          <span className="font-semibold tabular-nums">
            {priceLabel(price.amountSek, props.locale)}
          </span>
        </li>
      ))}
    </ul>
  );
}

type BookButtonProps = {
  readonly book: NoirBookTarget;
  readonly course: PublicCourse;
  readonly title: string;
};

/** The one "Boka" of a course. */
function BookButton(props: BookButtonProps) {
  const label = m.design_noir_book_course({ course: props.title });
  if (props.book === "preview") {
    return (
      <span className="noir-button max-sm:w-full">
        {m.course_book()}
        <NoirIcon className="size-4" name="arrow" />
      </span>
    );
  }
  if (props.book === "anchor") {
    return (
      <BookLink ariaLabel={label} className="noir-button max-sm:w-full" course={props.course}>
        {m.course_book()}
        <NoirIcon className="size-4" name="arrow" />
      </BookLink>
    );
  }
  return (
    <Link
      aria-label={label}
      className="noir-button max-sm:w-full"
      params={{ slug: props.course.slug }}
      to="/book/$slug"
    >
      {m.course_book()}
      <NoirIcon className="size-4" name="arrow" />
    </Link>
  );
}

/**
 * One course on the cream page, under a heavy black rule: its name in the
 * condensed capitals, then when (with the places left on each day), where
 * and the price as a ruled list, and a black button. On a phone the whole
 * course down to the calendar link is one screen. `BookLink` lands on its
 * id.
 *
 * A course takes bookings while it is open and a day has a place left;
 * otherwise, unless it is over, the button asks Sofie about a place instead.
 * A single class is named by its date, not by a weekday and a length.
 */
export function NoirCourse(props: NoirCourseProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const bookable = isBookable(course);
  const isOver = course.status === "closed";

  return (
    <article className="noir-course" id={`book-${course.slug}`}>
      <p className="noir-caps noir-ash">
        {courseKindLabel(course.kind)}
        {bookable ? null : (
          <span className="noir-dot font-semibold text-(--noir-ink)">
            {courseStatusLabel(isOver ? "closed" : "full")}
          </span>
        )}
      </p>
      <h3 className="noir-head mt-1 text-[clamp(1.9rem,7.5vw,2.5rem)]">{title}</h3>
      <p className="noir-ash mt-2 text-base leading-snug sm:mt-3 sm:text-[1.0625rem] sm:leading-normal">
        {localized(course.summary, props.locale)}
      </p>

      <dl className="noir-course__facts mt-3 sm:mt-6">
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li key={session.id}>
                <span className="block font-semibold">
                  {sessionDayLabel(course, { locale: props.locale, session })}
                </span>
                <SessionAside course={course} locale={props.locale} session={session} />
              </li>
            ))}
          </ul>
          {isSingleClass(course) ? null : (
            <p className="noir-ash mt-1">
              <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
              <span className="noir-dot">{m.course_weeks({ weeks: course.weeks })}</span>
            </p>
          )}
        </dd>

        <dt>{m.course_where()}</dt>
        <dd>
          {props.book === "preview" ? (
            <>
              <span className="block font-medium">{course.venue.name}</span>
              <span className="block">
                {m.design_noir_address({ address: course.venue.address, city: course.venue.city })}
              </span>
            </>
          ) : (
            <MapsLink className="inline-block" venue={course.venue} />
          )}
        </dd>

        <dt>{m.course_price_label()}</dt>
        <dd>
          <NoirPrices course={course} locale={props.locale} />
        </dd>
      </dl>

      <div className="flex flex-col gap-x-6 gap-y-1 border-t border-(--noir-line) pt-3.5 sm:flex-row sm:items-start sm:pt-6">
        {bookable ? <BookButton book={props.book} course={course} title={title} /> : null}
        {bookable || isOver ? null : (
          <a
            aria-label={m.design_noir_waitlist_course({ course: title })}
            className="noir-button noir-button--line max-sm:w-full"
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        )}
        {props.book === "preview" ? null : (
          <div className="flex flex-wrap items-start justify-center gap-x-6 sm:justify-start">
            <AddToCalendar
              booked={false}
              className="noir-calendar"
              sessions={course.sessions}
              slug={course.slug}
            />
            {props.book === "form" ? (
              <a className="noir-course__more" href={FAQ_HREF}>
                {m.course_faq_link()}
              </a>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

type NoirCoursesProps = {
  readonly book: NoirBookTarget;
  /** In the order to show them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/** The courses section on its paper page: a heading and one card per course. */
export function NoirCourses(props: NoirCoursesProps) {
  return (
    <section className="noir-light noir-light--paper" id="courses">
      <div className="mx-auto max-w-[76rem] px-5 py-16 sm:px-8 sm:py-28 lg:px-10">
        <div className="grid gap-x-20 gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="noir-caps">{m.nav_courses()}</p>
            <h2 className="noir-head noir-h2 mt-3">{m.courses_title()}</h2>
            <p className="noir-ash mt-5 max-w-[28rem]">{m.courses_intro()}</p>
          </div>
          {props.courses.length === 0 ? (
            <p className="noir-head border-t-[3px] border-(--noir-ink) pt-6 text-[1.75rem] leading-tight">
              {m.courses_empty()}
            </p>
          ) : (
            <ul className="grid gap-16 sm:gap-20">
              {props.courses.map((course) => (
                <li key={course.id}>
                  <NoirCourse book={props.book} course={course} locale={props.locale} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
