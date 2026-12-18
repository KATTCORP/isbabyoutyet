import { everyClassCancelled } from "@strongbysofie/backend/src/courses";
import type {
  CourseSession,
  PublicCourse,
  PublicCourseSession,
} from "@strongbysofie/backend/src/courses";

import { cn } from "@workspace/ui/lib/utils";

import { SessionCalendarButton } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import {
  BUTTON,
  CAPS,
  DOT_BEFORE,
  HEADING,
  LINE_BUTTON,
  LineIcon,
  PendingArrow,
  MapsLink,
  QUIET_LINK,
  SECTION_HEADING,
} from "@/components/site-ui";
import {
  classLabel,
  courseKindLabel,
  courseStartDate,
  courseStatusLabel,
  isSingleClass,
  localized,
  priceLabel,
  sessionDayLabel,
  sessionsPerWeekLabel,
} from "@/lib/course-format";
import { isBookable, isCancelled, spotsLabel } from "@/lib/course-spots";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** The page's own questions section, which a course on the home page links to. */
const FAQ_HREF = "#faq";

/**
 * Where a course's "Boka" leads: the booking form (the home page), or
 * nowhere (the admin's preview of a course being written, which has no
 * links at all).
 */
type BookTarget = "form" | "preview";

type CourseCardProps = {
  readonly book: BookTarget;
  readonly course: PublicCourse;
  readonly locale: Locale;
};

/** A course under a heavy ink rule. */
export const COURSE_RULE = "border-t-[3px] border-ink pt-[0.9rem] sm:pt-6";

/**
 * A course's facts as a ruled list: each label in small capitals beside its
 * value, the rules between them in the page's line colour.
 */
export const FACTS =
  "grid grid-cols-[4rem_1fr] gap-x-4 text-base leading-[1.4] *:border-t *:border-border *:py-1.5 sm:grid-cols-[6rem_1fr] sm:text-[1.0625rem] sm:*:py-[0.9rem] [&>dt]:pt-[0.575rem] [&>dt]:text-[0.75rem] [&>dt]:font-semibold [&>dt]:tracking-[0.16em] [&>dt]:text-muted-foreground [&>dt]:uppercase sm:[&>dt]:pt-[1.15rem]";

/** The places left on a session day: in ink, so it reads before the day's note. */
const SPOTS = "block font-medium text-ink";

/** The facts of a booking: each label over its value on a phone, beside it on wider screens. */
export const RECEIPT_FACTS =
  "grid-cols-[10rem_1fr] max-sm:block sm:grid-cols-[10rem_1fr] max-sm:[&>dd]:border-t-0 max-sm:[&>dd]:pt-[0.1rem] max-sm:[&>dt]:pb-0";

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

type SessionAsideProps = {
  readonly course: Pick<PublicCourse, "spotsPerSession">;
  readonly locale: Locale;
  /** The note's size, where it differs from the text around it (the booking form's cards). */
  readonly noteClassName: string;
  readonly session: PublicCourseSession;
};

/** Under a session day, on a course card and the booking form's day cards: the places left on it, then its note. */
export function SessionAside(props: SessionAsideProps) {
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
      {spots === null ? null : <span className={SPOTS}>{spots}</span>}
      {note === null ? null : (
        <span className={cn("block text-muted-foreground", props.noteClassName)}>
          {localized(note, props.locale)}
        </span>
      )}
    </>
  );
}

type CancelledClassesProps = {
  readonly course: Pick<PublicCourse, "cancelledClasses"> & {
    readonly sessions: ReadonlyArray<CourseSession>;
  };
  readonly locale: Locale;
};

/**
 * The classes Sofie cancelled, each with her reason: "❌ Inställt: Tisdag
 * 2 februari 10:00–11:00". On the course's card, its booking page and a
 * booking's own page.
 */
export function CancelledClasses(props: CancelledClassesProps) {
  const listed = props.course.cancelledClasses.flatMap((cls) => {
    const session = props.course.sessions.find((candidate) => candidate.id === cls.sessionId);
    return session === undefined ? [] : [{ cls, session }];
  });
  if (listed.length === 0) {
    return null;
  }
  return (
    <ul className="mt-2 grid gap-1.5" data-cancelled-classes="">
      {listed.map((entry) => (
        <li key={`${entry.cls.sessionId}-${entry.cls.date}`}>
          <span className="block font-semibold text-ink">
            {m.course_class_cancelled({
              class: classLabel({
                date: entry.cls.date,
                locale: props.locale,
                session: entry.session,
              }),
            })}
          </span>
          <span className="block text-muted-foreground">{entry.cls.reason}</span>
        </li>
      ))}
    </ul>
  );
}

type CoursePricesProps = {
  readonly course: Pick<PublicCourse, "prices" | "weeks">;
  readonly locale: Locale;
};

/**
 * What a course costs: a round's price for each number of days a week, or
 * just the price of a single class, which isn't "once a week".
 */
export function CoursePrices(props: CoursePricesProps) {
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
  readonly book: BookTarget;
  readonly course: PublicCourse;
  readonly title: string;
};

/** The one "Boka" of a course. */
function BookButton(props: BookButtonProps) {
  const label = m.course_book_label({ course: props.title });
  if (props.book === "preview") {
    return (
      <span className={cn(BUTTON, "max-sm:w-full")}>
        {m.course_book()}
        <LineIcon className="size-4" name="arrow" />
      </span>
    );
  }
  return (
    <BookLink ariaLabel={label} className={cn(BUTTON, "group max-sm:w-full")} course={props.course}>
      {m.course_book()}
      <PendingArrow />
    </BookLink>
  );
}

/**
 * One course on the cream page, under a heavy black rule: its name in the
 * condensed capitals, then when (with the places left on each day), where
 * and the price as a ruled list, and a black button. On a phone the whole
 * course down to the calendar link is one screen. "Så tränar vi" links to
 * its id.
 *
 * A course takes bookings while it is open and a day has a place left;
 * otherwise, unless it is over, the button asks Sofie about a place instead.
 * A single class is named by its date, not by a weekday and a length.
 */
export function CourseCard(props: CourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const bookable = isBookable(course);
  const isOver = course.status === "closed";
  const cancelled = isCancelled(course);

  return (
    <article className={COURSE_RULE} id={`book-${course.slug}`}>
      <p className={cn(CAPS, "text-muted-foreground")}>
        {courseKindLabel(course.kind)}
        {bookable ? null : (
          <span className={cn(DOT_BEFORE, "font-semibold text-foreground")}>
            {cancelled
              ? m.course_status_cancelled()
              : courseStatusLabel(isOver ? "closed" : "full")}
          </span>
        )}
      </p>
      <h3 className={`${HEADING} mt-1 text-[clamp(1.9rem,7.5vw,2.5rem)]`}>{title}</h3>
      <p className="mt-2 text-muted-foreground text-base leading-snug sm:mt-3 sm:text-[1.0625rem] sm:leading-normal">
        {localized(course.summary, props.locale)}
      </p>

      <dl className={cn(FACTS, "mt-3 sm:mt-6")}>
        <dt>{m.course_when()}</dt>
        <dd>
          <ul>
            {course.sessions.map((session) => (
              <li key={session.id}>
                <span className="flex items-center gap-1 font-semibold">
                  {sessionDayLabel(course, { locale: props.locale, session })}
                  {/* A day whose every class is cancelled has nothing to put in a calendar. */}
                  {props.book === "preview" || everyClassCancelled(course, session) ? null : (
                    <SessionCalendarButton
                      course={course}
                      locale={props.locale}
                      session={session}
                    />
                  )}
                </span>
                {/* Cancelled, its places say nothing any more. */}
                {cancelled ? null : (
                  <SessionAside
                    course={course}
                    locale={props.locale}
                    noteClassName=""
                    session={session}
                  />
                )}
              </li>
            ))}
          </ul>
          {isSingleClass(course) ? null : (
            <p className="mt-1 text-muted-foreground">
              <span>{m.course_starts({ date: courseStartDate(course, props.locale) })}</span>
              <span className={DOT_BEFORE}>{m.course_weeks({ weeks: course.weeks })}</span>
            </p>
          )}
          <CancelledClasses course={course} locale={props.locale} />
        </dd>

        <dt>{m.course_where()}</dt>
        <dd>
          {props.book === "preview" ? (
            <>
              <span className="block font-medium">{course.venue.name}</span>
              <span className="block">
                {m.venue_address({ address: course.venue.address, city: course.venue.city })}
              </span>
            </>
          ) : (
            <MapsLink className="inline-block" venue={course.venue} />
          )}
        </dd>

        <dt>{m.course_price_label()}</dt>
        <dd>
          <CoursePrices course={course} locale={props.locale} />
        </dd>
      </dl>

      <div className="flex flex-col gap-x-6 gap-y-1 border-t border-border pt-3.5 sm:flex-row sm:items-start sm:pt-6">
        {bookable ? <BookButton book={props.book} course={course} title={title} /> : null}
        {bookable || isOver || cancelled ? null : (
          <a
            aria-label={m.course_waitlist_label({ course: title })}
            className={cn(LINE_BUTTON, "max-sm:w-full")}
            href={waitlistHref(title)}
          >
            {m.course_join_waitlist()}
          </a>
        )}
        {props.book === "preview" ? null : (
          <div className="flex flex-wrap items-start justify-center gap-x-6 sm:justify-start">
            {props.book === "form" ? (
              <a className={QUIET_LINK} href={FAQ_HREF}>
                {m.course_faq_link()}
              </a>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

type CourseListProps = {
  readonly book: BookTarget;
  /** In the order to show them. */
  readonly courses: ReadonlyArray<PublicCourse>;
  readonly locale: Locale;
};

/** The courses section on its paper page: a heading and one card per course. */
export function CourseList(props: CourseListProps) {
  return (
    <section className="surface-paper" id="courses">
      <div className="mx-auto max-w-[76rem] px-5 py-16 sm:px-8 sm:py-28 lg:px-10">
        <div className="grid gap-x-20 gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className={CAPS}>{m.nav_courses()}</p>
            <h2 className={`${HEADING} ${SECTION_HEADING} mt-3`}>{m.courses_title()}</h2>
            <p className="mt-5 max-w-[28rem] text-muted-foreground">{m.courses_intro()}</p>
          </div>
          {props.courses.length === 0 ? (
            <p className={`${HEADING} border-t-[3px] border-ink pt-6 text-[1.75rem]`}>
              {m.courses_empty()}
            </p>
          ) : (
            <ul className="grid gap-16 sm:gap-20">
              {props.courses.map((course) => (
                <li key={course.id}>
                  <CourseCard book={props.book} course={course} locale={props.locale} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
