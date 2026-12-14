import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { AddToCalendar } from "@/components/add-to-calendar";
import { ArrowIcon, EditorialPhoto } from "@/components/designs/editorial/editorial-photo";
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
import { photos } from "@/lib/placeholder-photos";
import type { Photo } from "@/lib/placeholder-photos";
import { CONTACT_EMAIL } from "@/lib/site";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** Spreads cycle through these, so each course gets its own picture. */
const featurePhotos: ReadonlyArray<Photo> = [
  photos.glovesPortrait,
  photos.padKick,
  photos.floorWork,
  photos.blueGloves,
];

/** "01", "02": magazine numbering. */
export function issueNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}

function featureId(course: PublicCourse) {
  return `feature-${course.slug}`;
}

export function mailtoContact() {
  return `mailto:${CONTACT_EMAIL}`;
}

/** The contents page: every course as one numbered line. */
export function CourseContents(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <ol className="border-b border-(--ink)">
      {props.courses.map((course, index) => (
        <li className="border-t border-(--ink)" key={course.id}>
          <a
            className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 py-5 transition-colors duration-300 hover:bg-(--plum) hover:text-(--bone) sm:gap-x-8 sm:px-4 md:grid-cols-[6rem_1fr_auto_auto]"
            href={`#${featureId(course)}`}
          >
            <span className="ed-numeral row-span-2 text-5xl text-(--plum) group-hover:text-(--blush) sm:text-7xl md:row-span-1">
              {issueNumber(index)}
            </span>
            <span className="min-w-0">
              <span className="ed-label block text-xs text-(--plum) group-hover:text-(--blush)">
                {courseKindLabel(course.kind)}
              </span>
              <span className="ed-serif block text-2xl leading-tight font-bold italic sm:text-3xl">
                {localized(course.title, props.locale)}
              </span>
            </span>
            <span className="ed-caption col-start-2 md:col-start-auto">
              {m.course_starts({ date: courseStartDate(course, props.locale) })}
            </span>
            <span className="col-start-3 row-span-2 row-start-1 flex items-center gap-3 md:col-start-auto md:row-span-1">
              <span className="ed-label hidden text-xs lg:inline">
                {courseStatusLabel(course.status)}
              </span>
              <ArrowIcon className="size-7 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </a>
        </li>
      ))}
    </ol>
  );
}

/** One course as a magazine spread: photo, huge number, story, spec sheet. */
export function CourseFeature(props: { course: PublicCourse; index: number; locale: Locale }) {
  const course = props.course;
  const locale = props.locale;
  const photo = featurePhotos[props.index % featurePhotos.length] ?? photos.kickBag;
  const flipped = props.index % 2 === 1;
  const titleId = `${featureId(course)}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className={`relative grid scroll-mt-6 gap-8 py-14 sm:py-20 lg:grid-cols-12 lg:gap-x-10 lg:py-28 ${course.status === "full" ? "ed-full" : ""}`}
      id={featureId(course)}
    >
      <div
        className={`ed-reveal relative lg:row-start-1 ${flipped ? "lg:col-span-6 lg:col-start-7" : "lg:col-span-7 lg:col-start-1"}`}
      >
        <EditorialPhoto
          captionClassName="text-(--ed-ink-soft)"
          className=""
          eager={false}
          imageClassName="aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5]"
          photo={photo}
        />
        <span
          aria-hidden="true"
          className={`ed-numeral ed-outline pointer-events-none absolute -top-10 text-[9rem] sm:-top-16 sm:text-[13rem] lg:text-[16rem] ${flipped ? "-left-2 lg:-left-16" : "-right-2 lg:-right-16"}`}
        >
          {issueNumber(props.index)}
        </span>
        {course.status === "full" ? (
          <p className="ed-stamp ed-label absolute top-1/2 left-1/2 -translate-1/2 bg-(--bone) px-5 py-3 text-2xl text-(--plum) sm:text-4xl">
            {courseStatusLabel(course.status)}
          </p>
        ) : null}
      </div>

      <div
        className={`flex flex-col justify-end lg:row-start-1 ${flipped ? "lg:col-span-5 lg:col-start-1" : "lg:col-span-5 lg:col-start-8"}`}
      >
        <p className="ed-label flex flex-wrap items-center gap-x-3 text-sm text-(--plum)">
          <span>{issueNumber(props.index)}</span>
          <span aria-hidden="true" className="h-px w-8 bg-current" />
          <span>{courseKindLabel(course.kind)}</span>
        </p>
        <h3 className="ed-display mt-4 text-[2.6rem] sm:text-6xl xl:text-7xl" id={titleId}>
          {localized(course.title, locale)}
        </h3>
        <p className="ed-lede ed-dropcap mt-6 text-lg sm:text-xl">
          {localized(course.summary, locale)}
        </p>

        <p className="ed-caption mt-8 border-t border-(--ink) pt-3 text-sm">
          {m.course_starts({ date: courseStartDate(course, locale) })}
          <span
            aria-hidden="true"
            className="mx-2 inline-block size-1 rounded-full bg-current align-middle"
          />
          {m.course_weeks({ weeks: course.weeks })}
        </p>

        <dl className="mt-2 divide-y divide-(--ink)/25 border-y border-(--ink)/25">
          <SpecRow label={m.course_when()}>
            <ul className="space-y-2">
              {course.sessions.map((session) => (
                <li key={session.id}>
                  <span className="font-semibold capitalize">{weekdayPlural(session.weekday)}</span>{" "}
                  <span className="tabular-nums">{sessionTime(session)}</span>
                  {session.note === null ? null : (
                    <span className="ed-serif block text-base text-(--plum) italic">
                      {localized(session.note, locale)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </SpecRow>
          <SpecRow label={m.course_where()}>
            <span className="font-semibold">{course.venue.name}</span>
            <a
              className="ed-link block"
              href={googleMapsUrl(course.venue)}
              rel="noopener"
              target="_blank"
            >
              {course.venue.address}
              {", "}
              {course.venue.city}
            </a>
          </SpecRow>
          <SpecRow label={m.course_price_label()}>
            <ul className="space-y-1">
              {course.prices.map((price) => (
                <li
                  className="flex items-baseline justify-between gap-4"
                  key={price.sessionsPerWeek}
                >
                  <span>{sessionsPerWeekLabel(price.sessionsPerWeek)}</span>
                  <span className="ed-numeral text-3xl whitespace-nowrap text-(--plum) sm:text-4xl">
                    {priceLabel(price.amountSek, locale)}
                  </span>
                </li>
              ))}
            </ul>
          </SpecRow>
        </dl>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
          <CourseAction course={course} locale={locale} />
          <p className="ed-label flex items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${course.status === "open" ? "bg-(--blush)" : "bg-(--ink)/40"}`}
            />
            {courseStatusLabel(course.status)}
          </p>
        </div>
        <AddToCalendar
          className="ed-serif mt-6 text-lg [&_a]:underline [&_a]:decoration-1 [&_a]:underline-offset-[0.2em] [&_a:hover]:text-(--plum) [&_summary]:cursor-pointer [&_summary]:text-(--plum) [&_summary]:italic [&_ul]:mt-2 [&_ul]:space-y-1"
          course={course}
          locale={locale}
        />
      </div>
    </article>
  );
}

function SpecRow(props: { children: ReactNode; label: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-4 py-4 sm:grid-cols-[7rem_1fr]">
      <dt className="ed-label pt-1 text-xs text-(--plum)">{props.label}</dt>
      <dd>{props.children}</dd>
    </div>
  );
}

function CourseAction(props: { course: PublicCourse; locale: Locale }) {
  if (props.course.status === "open") {
    return (
      <a
        aria-label={m.design_editorial_book_course({
          course: localized(props.course.title, props.locale),
        })}
        className="group ed-label inline-flex min-h-12 items-center gap-3 bg-(--plum) px-7 text-base text-(--bone) transition-colors hover:bg-(--ink)"
        href={`#book-${props.course.slug}`}
      >
        {m.course_book()}
        <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
      </a>
    );
  }
  if (props.course.status === "full") {
    return (
      <a className="ed-serif ed-link text-xl text-(--plum) italic" href={mailtoContact()}>
        {m.course_join_waitlist()}
      </a>
    );
  }
  return null;
}
