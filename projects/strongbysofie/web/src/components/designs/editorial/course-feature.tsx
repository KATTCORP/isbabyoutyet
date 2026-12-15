import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";
import type { ReactNode } from "react";

import { AddToCalendar } from "@/components/add-to-calendar";
import { BookLink } from "@/components/book-link";
import { ArrowIcon, EditorialPhoto } from "@/components/designs/editorial/editorial-photo";
import { issueNumber, mailtoContact, wrap } from "@/components/designs/editorial/layout";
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
import { photos } from "@/lib/photos";
import type { Photo } from "@/lib/photos";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

type FeaturePhoto = {
  /** Sofie's line about the picture, printed under it. */
  readonly caption: () => string;
  /** Object position that keeps every face in the 4:5 page. */
  readonly crop: string;
  readonly photo: Photo;
  /** How far down the "fully booked" stamp lands: on wall, ceiling or mat, never on a face. */
  readonly stamp: string;
};

/**
 * Each kind of course cycles through its own pictures: mums and babies for
 * mammaträning, technique for tjejträning. Sofie's photos are tall, so every
 * one runs as a portrait page.
 */
const featurePhotos = {
  mammatraning: [
    {
      caption: m.design_editorial_caption_gloves_grin,
      crop: "object-top",
      photo: photos.glovesGrin,
      stamp: "top-[86%]",
    },
    {
      caption: m.design_editorial_caption_pads_over_baby,
      crop: "object-bottom",
      photo: photos.padsOverBaby,
      stamp: "top-[14%]",
    },
    {
      caption: m.design_editorial_caption_crawl_together,
      crop: "object-[50%_73%]",
      photo: photos.crawlTogether,
      stamp: "top-[90%]",
    },
  ],
  tjejtraning: [
    {
      caption: m.design_editorial_caption_body_kick,
      crop: "object-[50%_74%]",
      photo: photos.bodyKick,
      stamp: "top-[12%]",
    },
    {
      caption: m.design_editorial_caption_guard_up,
      crop: "object-[50%_88%]",
      photo: photos.guardUp,
      stamp: "top-[12%]",
    },
    {
      caption: m.design_editorial_caption_pad_cross,
      crop: "object-[50%_69%]",
      photo: photos.padCross,
      stamp: "top-[10%]",
    },
  ],
} as const satisfies Record<CourseKind, ReadonlyArray<FeaturePhoto>>;

const fallbackPhoto: FeaturePhoto = featurePhotos.mammatraning[0];

/** The picture for the course at `index`: the nth of its kind gets the nth photo. */
function featurePhoto(courses: ReadonlyArray<PublicCourse>, index: number): FeaturePhoto {
  const course = courses[index];
  if (course === undefined) {
    return fallbackPhoto;
  }
  const earlierOfKind = courses.slice(0, index).filter((other) => other.kind === course.kind);
  const cycle = featurePhotos[course.kind];
  return cycle[earlierOfKind.length % cycle.length] ?? fallbackPhoto;
}

/** "tisdagar och torsdagar": the days a course meets, as one phrase. */
function weekdayList(course: PublicCourse, locale: Locale) {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
    course.sessions.map((session) => weekdayPlural(session.weekday)),
  );
}

function featureId(course: PublicCourse) {
  return `feature-${course.slug}`;
}

/** The contents page: every course as one numbered line. */
export function CourseContents(props: { courses: ReadonlyArray<PublicCourse>; locale: Locale }) {
  return (
    <ol className="border-b-2 border-(--plum)">
      {props.courses.map((course, index) => (
        <li
          className="border-t border-(--ed-rule) first:border-t-2 first:border-(--plum)"
          key={course.id}
        >
          <a
            className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-4 py-5 transition-colors duration-300 hover:bg-(--ed-rose) sm:gap-x-6 sm:px-3"
            href={`#${featureId(course)}`}
          >
            <span className="ed-numeral w-[1.25em] text-5xl text-(--plum) sm:text-6xl">
              {issueNumber(index)}
            </span>
            <span className="min-w-0">
              <span className="ed-serif block text-2xl leading-tight font-bold italic sm:text-3xl">
                {localized(course.title, props.locale)}
              </span>
              <span className="ed-serif mt-1 block text-lg leading-snug text-(--plum) italic first-letter:uppercase">
                {weekdayList(course, props.locale)}
              </span>
              <span className="ed-caption mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-(--ed-ink-soft)">
                {m.course_starts({ date: courseStartDate(course, props.locale) })}
                <StatusTag course={course} />
              </span>
            </span>
            <ArrowIcon className="size-7 text-(--plum) transition-transform duration-300 group-hover:translate-x-1" />
          </a>
        </li>
      ))}
    </ol>
  );
}

/** "Öppen för bokning" on a blush tag, "Fullbokad" as a quiet outline. */
function StatusTag(props: { course: PublicCourse }) {
  return (
    <span
      className={`ed-label rounded-full px-2.5 py-1 text-[0.7rem] leading-none text-(--ink) not-italic ${props.course.status === "open" ? "bg-(--blush)" : "border border-(--ink)/45"}`}
    >
      {courseStatusLabel(props.course.status)}
    </span>
  );
}

/** One course as a magazine spread: a portrait photo with its caption, huge number, story, spec sheet. */
export function CourseFeature(props: {
  courses: ReadonlyArray<PublicCourse>;
  index: number;
  locale: Locale;
}) {
  const course = props.courses[props.index];
  if (course === undefined) {
    return null;
  }
  const locale = props.locale;
  const picture = featurePhoto(props.courses, props.index);
  // Every other spread is printed on blush paper with the photo on the right.
  const flipped = props.index % 2 === 1;
  const titleId = `${featureId(course)}-title`;

  return (
    <article
      aria-labelledby={titleId}
      className={`scroll-mt-4 ${flipped ? "ed-rose" : ""} ${course.status === "full" ? "ed-full" : ""}`}
      id={featureId(course)}
    >
      <div
        className={`${wrap} grid gap-x-10 gap-y-9 pt-20 pb-14 sm:pt-24 sm:pb-20 lg:grid-cols-12 lg:items-center lg:py-28`}
      >
        <div
          className={`ed-reveal relative min-w-0 lg:row-start-1 ${flipped ? "lg:col-span-6 lg:col-start-7" : "lg:col-span-6 lg:col-start-1"}`}
        >
          <EditorialPhoto
            caption={picture.caption}
            captionClassName="text-(--ed-ink-soft)"
            className=""
            frameClassName="rounded-sm"
            imageClassName={`aspect-[4/5] ${picture.crop}`}
            photo={picture.photo}
          />
          <span
            aria-hidden="true"
            className={`ed-numeral ed-outline pointer-events-none absolute -top-14 text-[8rem] sm:-top-20 sm:text-[12rem] lg:-top-24 lg:text-[15rem] ${flipped ? "left-0 lg:-left-20" : "right-0 lg:-right-20"}`}
          >
            {issueNumber(props.index)}
          </span>
          {course.status === "full" ? (
            <p
              className={`ed-stamp ed-label absolute -translate-1/2 bg-(--ed-paper) px-5 py-3 text-2xl whitespace-nowrap text-(--plum) sm:text-4xl ${picture.stamp} ${flipped ? "left-[64%]" : "left-[36%]"}`}
            >
              {courseStatusLabel(course.status)}
            </p>
          ) : null}
        </div>

        {/*
          The spec sheet: everything about the course, tight enough on a phone to
          fit one screen. Booking links land here, with the photo just above.
        */}
        <div
          className={`min-w-0 scroll-mt-4 lg:row-start-1 ${flipped ? "lg:col-span-5 lg:col-start-1" : "lg:col-span-5 lg:col-start-8"}`}
          id={`book-${course.slug}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="ed-label flex flex-wrap items-center gap-x-3 text-sm text-(--plum)">
              <span>{issueNumber(props.index)}</span>
              <span aria-hidden="true" className="h-px w-8 bg-current max-sm:hidden" />
              <span>{courseKindLabel(course.kind)}</span>
            </p>
            <StatusTag course={course} />
          </div>
          <h3
            className="ed-display mt-2 text-[2.1rem] wrap-break-word sm:mt-4 sm:text-6xl lg:text-5xl xl:text-[4rem] 2xl:text-7xl"
            id={titleId}
          >
            {localized(course.title, locale)}
          </h3>
          <p className="ed-lede mt-2 text-base leading-[1.4] sm:mt-6 sm:text-xl sm:leading-normal">
            {localized(course.summary, locale)}
          </p>

          <p className="ed-caption mt-3 text-[0.9375rem] text-(--plum) sm:mt-9 sm:text-base">
            {m.course_starts({ date: courseStartDate(course, locale) })}
            <span
              aria-hidden="true"
              className="mx-2.5 inline-block size-1 rounded-full bg-current align-middle"
            />
            {m.course_weeks({ weeks: course.weeks })}
          </p>
          {/* When: the biggest thing after the title, weekday and time on one line. */}
          <ul
            aria-label={m.course_when()}
            className="mt-1.5 divide-y divide-(--ed-rule) border-y-2 border-(--plum) sm:mt-3"
          >
            {course.sessions.map((session) => (
              <li className="py-2 sm:py-4" key={session.id}>
                <p className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
                  <span className="ed-display text-2xl capitalize sm:text-[2.5rem]">
                    {weekdayPlural(session.weekday)}
                  </span>
                  <span className="ed-serif text-lg leading-none whitespace-nowrap tabular-nums sm:text-[1.75rem]">
                    {sessionTime(session)}
                  </span>
                </p>
                {session.note === null ? null : (
                  <p className="ed-serif mt-0.5 text-[0.9375rem] leading-snug text-(--plum) italic sm:mt-2 sm:text-[1.0625rem]">
                    {localized(session.note, locale)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <dl className="divide-y divide-(--ed-rule) border-b border-(--ed-rule)">
            <SpecRow label={m.course_where()}>
              {/* The address as small print, with the map one tap away. */}
              <a
                className="flex min-h-11 flex-wrap items-center gap-x-2.5 sm:block"
                href={googleMapsUrl(course.venue)}
                rel="noopener"
                target="_blank"
              >
                <span className="font-semibold">{course.venue.name}</span>
                <span className="ed-caption ed-link text-[0.9375rem] sm:flex sm:min-h-9 sm:items-center">
                  {course.venue.address}
                  {", "}
                  {course.venue.city}
                </span>
              </a>
            </SpecRow>
            <SpecRow label={m.course_price_label()}>
              {/* Side by side on a phone, one under the other with room. */}
              <ul className="grid grid-cols-2 gap-x-4 gap-y-2 py-2 sm:block sm:space-y-2 sm:py-0">
                {course.prices.map((price) => (
                  <li
                    className="sm:flex sm:items-baseline sm:justify-between sm:gap-4"
                    key={price.sessionsPerWeek}
                  >
                    <span className="block text-[0.9375rem] leading-snug sm:text-[1.0625rem]">
                      {sessionsPerWeekLabel(price.sessionsPerWeek)}
                    </span>
                    <span className="ed-numeral mt-1.5 block text-[1.7rem] whitespace-nowrap text-(--plum) sm:mt-0 sm:text-4xl">
                      {priceLabel(price.amountSek, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </SpecRow>
          </dl>

          <div className="mt-3 flex flex-wrap items-start gap-x-5 gap-y-1 sm:mt-8 sm:gap-y-3">
            <CourseAction course={course} locale={locale} />
            <AddToCalendar className="ed-smallprint" course={course} locale={locale} />
          </div>
        </div>
      </div>
    </article>
  );
}

/** Label hidden on a phone (the row speaks for itself there), beside from `sm`. */
function SpecRow(props: { children: ReactNode; label: string }) {
  return (
    <div className="grid gap-x-4 sm:grid-cols-[6.5rem_1fr] sm:py-4">
      <dt className="ed-label text-sm text-(--plum) max-sm:sr-only sm:pt-0.5">{props.label}</dt>
      <dd>{props.children}</dd>
    </div>
  );
}

function CourseAction(props: { course: PublicCourse; locale: Locale }) {
  if (props.course.status === "open") {
    return (
      <BookLink
        ariaLabel={m.design_editorial_book_course({
          course: localized(props.course.title, props.locale),
        })}
        className="group ed-button ed-label"
        course={props.course}
      >
        {m.course_book()}
        <ArrowIcon className="size-5 transition-transform group-hover:translate-x-1" />
      </BookLink>
    );
  }
  if (props.course.status === "full") {
    return (
      <a className="ed-button ed-button-quiet ed-label" href={mailtoContact()}>
        {m.course_join_waitlist()}
      </a>
    );
  }
  return null;
}
