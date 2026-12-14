import { AddToCalendar } from "@/components/add-to-calendar";
import type { PublicCourse, PublicCourseStatus } from "@strongbysofie/backend/src/courses";

import { MapsLink, NestIcon } from "@/components/designs/nest/nest-ui";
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
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type NestCourseCardProps = {
  readonly course: PublicCourse;
  readonly locale: Locale;
};

const statusChip = {
  closed: "bg-(--nest-sand) text-(--nest-muted)",
  full: "bg-(--nest-peach-soft) text-(--nest-rose-ink)",
  open: "bg-(--nest-sage-soft) text-(--nest-forest)",
} as const satisfies Record<PublicCourseStatus, string>;

const statusDot = {
  closed: "bg-(--nest-muted)",
  full: "bg-(--nest-rose-ink)",
  open: "bg-(--nest-forest)",
} as const satisfies Record<PublicCourseStatus, string>;

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/** One course as a calm schedule card: days and times first, then where and what it costs. */
export function NestCourseCard(props: NestCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);

  return (
    <article className="flex h-full flex-col rounded-[2rem] bg-(--nest-card) p-6 shadow-[0_1px_0_var(--nest-oat),0_18px_40px_-28px_rgb(36_51_46/0.35)] sm:p-7">
      <div className="flex flex-wrap items-center gap-2">
        <p className="rounded-full border border-(--nest-oat) px-3 py-1 text-sm font-medium text-(--nest-muted)">
          {courseKindLabel(course.kind)}
        </p>
        <p
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${statusChip[course.status]}`}
        >
          <span aria-hidden="true" className={`size-2 rounded-full ${statusDot[course.status]}`} />
          {courseStatusLabel(course.status)}
        </p>
      </div>

      <h3 className="nest-heading mt-5 text-[1.75rem]">{title}</h3>
      <p className="mt-3 text-(--nest-muted)">{localized(course.summary, props.locale)}</p>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.95rem]">
        <NestIcon className="size-5 text-(--nest-eucalyptus)" name="calendar" />
        <p className="font-semibold">
          {m.course_starts({ date: courseStartDate(course, props.locale) })}
        </p>
        <p className="text-(--nest-muted)">{m.course_weeks({ weeks: course.weeks })}</p>
        <ol aria-hidden="true" className="flex flex-wrap gap-1">
          {Array.from({ length: course.weeks }, (_, week) => (
            <li
              className={`size-2.5 rounded-full ${week === 0 ? "bg-(--nest-forest)" : "border-[1.5px] border-(--nest-eucalyptus)"}`}
              key={week}
            />
          ))}
        </ol>
      </div>

      <h4 className="sr-only">{m.course_when()}</h4>
      <ul className="mt-5 grid gap-2.5">
        {course.sessions.map((session) => (
          <li className="rounded-3xl bg-(--nest-sage-soft) px-5 py-4" key={session.id}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="nest-heading block text-[1.6rem] first-letter:uppercase">
                {weekdayPlural(session.weekday)}
              </span>
              <span className="text-lg font-semibold text-(--nest-forest)">
                {sessionTime(session)}
              </span>
            </p>
            {session.note ? (
              <p className="mt-1.5 flex items-start gap-2 text-[0.95rem] leading-snug text-(--nest-rose-ink)">
                <NestIcon className="mt-0.5 size-4 shrink-0" name="heart" />
                {localized(session.note, props.locale)}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <h4 className="sr-only">{m.course_where()}</h4>
      <MapsLink
        className="nest-lift mt-5 rounded-2xl text-[0.95rem] leading-snug"
        venue={course.venue}
      />

      <h4 className="mt-6 text-xs font-semibold tracking-[0.16em] text-(--nest-muted) uppercase">
        {m.course_price_label()}
      </h4>
      <ul className="mt-2 divide-y divide-(--nest-oat) border-y border-(--nest-oat)">
        {course.prices.map((price) => (
          <li
            className="flex items-baseline justify-between gap-3 py-2.5"
            key={price.sessionsPerWeek}
          >
            <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
            <span className="text-xl font-semibold whitespace-nowrap">
              {priceLabel(price.amountSek, props.locale)}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto grid gap-2 pt-6">
        {course.status === "open" ? (
          <a
            aria-label={m.design_nest_book_course({ course: title })}
            className="nest-lift inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-(--nest-forest) px-6 text-lg font-semibold text-(--nest-card) hover:bg-(--nest-forest-deep)"
            href={`#book-${course.slug}`}
          >
            {m.course_book()}
            <NestIcon className="size-5" name="arrow" />
          </a>
        ) : null}
        {course.status === "full" ? (
          <a
            aria-label={m.design_nest_waitlist_course({ course: title })}
            className="nest-lift inline-flex min-h-13 items-center justify-center gap-2 rounded-full border-2 border-(--nest-forest) px-6 text-center font-semibold text-(--nest-forest) hover:bg-(--nest-sage-soft)"
            href={waitlistHref(title)}
          >
            <NestIcon className="size-5 shrink-0" name="mail" />
            {m.course_join_waitlist()}
          </a>
        ) : null}
        <AddToCalendar className="nest-calendar" course={course} locale={props.locale} />
      </div>
    </article>
  );
}
