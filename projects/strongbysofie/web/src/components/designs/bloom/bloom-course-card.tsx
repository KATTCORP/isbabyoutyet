import type {
  CourseKind,
  PublicCourse,
  PublicCourseStatus,
} from "@strongbysofie/backend/src/courses";

import { AddToCalendar } from "@/components/add-to-calendar";
import {
  BloomArrow,
  BloomCalendar,
  BloomExternal,
  BloomFlower,
  BloomHeart,
  BloomPin,
} from "@/components/designs/bloom/bloom-ornaments";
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

/** The wash at the top of a card: blush for mums, apricot for the women's class. */
const kindWash = {
  mammatraning: "bg-(--bloom-blush)",
  tjejtraning: "bg-(--bloom-apricot-soft)",
} as const satisfies Record<CourseKind, string>;

const kindBlob = {
  mammatraning: "bg-(--bloom-blush-deep)",
  tjejtraning: "bg-(--bloom-apricot)",
} as const satisfies Record<CourseKind, string>;

const statusPill = {
  closed: "bg-(--bloom-oat) text-(--bloom-muted)",
  full: "bg-(--bloom-card) text-(--bloom-terracotta)",
  open: "bg-(--bloom-plum) text-[#fffaf6]",
} as const satisfies Record<PublicCourseStatus, string>;

function bookingHref(slug: string) {
  return `#book-${slug}`;
}

function waitlistHref(title: string) {
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(title)}`;
}

/** One course as a soft card: wash header, schedule, place, prices, next steps. */
export function BloomCourseCard(props: BloomCourseCardProps) {
  const course = props.course;
  const title = localized(course.title, props.locale);
  const isClosed = course.status === "closed";
  const wash = isClosed ? "bg-(--bloom-oat)" : kindWash[course.kind];

  return (
    <article className="bloom-card flex h-full flex-col overflow-hidden rounded-[2rem]">
      <header className={`relative isolate overflow-hidden px-6 pt-7 pb-7 sm:px-8 ${wash}`}>
        <span
          aria-hidden="true"
          className={`bloom-blob absolute -top-16 -right-14 -z-10 size-44 opacity-70 ${isClosed ? "bg-(--bloom-paper)" : kindBlob[course.kind]}`}
        />
        <BloomFlower className="absolute top-6 right-6 size-9 text-(--bloom-plum)/45" />
        <div className="flex flex-wrap items-center gap-2 pr-12">
          <p className="bloom-pill bg-(--bloom-card)/80 text-(--bloom-plum)">
            {courseKindLabel(course.kind)}
          </p>
          <p className={`bloom-pill ${statusPill[course.status]}`}>
            {courseStatusLabel(course.status)}
          </p>
        </div>
        <h3 className="bloom-serif mt-5 text-[2rem] leading-[1.08] text-(--bloom-plum) sm:text-[2.25rem]">
          {title}
        </h3>
        <p className="mt-3 leading-relaxed">{localized(course.summary, props.locale)}</p>
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.95rem] font-bold">
          <span className="inline-flex items-center gap-2">
            <BloomCalendar className="size-5 text-(--bloom-terracotta)" />
            {m.course_starts({ date: courseStartDate(course, props.locale) })}
          </span>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-(--bloom-terracotta)" />
          <span>{m.course_weeks({ weeks: course.weeks })}</span>
        </p>
      </header>

      <div className="flex flex-1 flex-col gap-7 px-6 pt-7 pb-8 sm:px-8">
        <section>
          <h4 className="bloom-eyebrow">{m.course_when()}</h4>
          <ul className="mt-3 grid gap-2.5">
            {course.sessions.map((session) => (
              <li className="rounded-2xl bg-(--bloom-paper) px-4 py-3" key={session.id}>
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="bloom-serif text-xl text-(--bloom-plum) first-letter:uppercase">
                    {weekdayPlural(session.weekday)}
                  </span>
                  <span className="font-bold tabular-nums">{sessionTime(session)}</span>
                </p>
                {session.note ? (
                  <p className="mt-1 flex items-start gap-2 text-[0.95rem] leading-snug text-(--bloom-muted)">
                    <BloomHeart className="mt-0.5 size-4 shrink-0 text-(--bloom-terracotta)" />
                    <span className="bloom-italic">{localized(session.note, props.locale)}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h4 className="bloom-eyebrow">{m.course_where()}</h4>
          <a
            aria-label={m.design_bloom_open_map_venue({
              address: course.venue.address,
              venue: course.venue.name,
            })}
            className="group mt-3 flex items-start gap-3 rounded-2xl px-1 py-1 transition-colors hover:bg-(--bloom-paper)"
            href={googleMapsUrl(course.venue)}
            rel="noopener noreferrer"
            target="_blank"
          >
            <BloomPin className="mt-0.5 size-6 shrink-0 text-(--bloom-terracotta)" />
            <address className="not-italic">
              <span className="font-bold">{course.venue.name}</span>
              <br />
              {course.venue.address}
              <br />
              {course.venue.city}
              <span className="bloom-link mt-1 flex items-center gap-1 text-sm">
                {m.design_bloom_open_map()}
                <BloomExternal className="size-4" />
              </span>
            </address>
          </a>
        </section>

        <section>
          <h4 className="bloom-eyebrow">{m.course_price_label()}</h4>
          <p className="mt-2 text-sm text-(--bloom-muted)">{m.design_bloom_pick_how_often()}</p>
          <ul className="mt-3 grid gap-2">
            {course.prices.map((price) => (
              <li
                className="flex items-center justify-between gap-3 border-b border-dashed border-(--bloom-plum)/20 pb-2 last:border-0 last:pb-0"
                key={price.sessionsPerWeek}
              >
                <span className="font-semibold">{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                <span className="bloom-serif text-2xl whitespace-nowrap text-(--bloom-plum)">
                  {priceLabel(price.amountSek, props.locale)}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-auto grid gap-3 pt-2">
          {course.status === "open" ? (
            <a
              aria-label={m.design_bloom_book_course({ course: title })}
              className="bloom-button bloom-button--plum w-full text-lg"
              href={bookingHref(course.slug)}
            >
              {m.course_book()}
              <BloomArrow className="size-5" />
            </a>
          ) : null}
          {course.status === "full" ? (
            <a
              aria-label={m.design_bloom_waitlist_course({ course: title })}
              className="bloom-button bloom-button--soft w-full text-center"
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
