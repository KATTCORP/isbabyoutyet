/**
 * What the share images (`/og/...`) say, and the address each one is at.
 *
 * An image's address carries a version: its language and a checksum of
 * exactly what it shows and the build that draws it (`sv-1x2y3z`). What is
 * at an address never changes, so it is cached for good, and a page's
 * `og:image` names the current one: a link shared after Sofie changes a
 * course points at a new address, which Facebook, Messenger, Slack and the
 * rest fetch afresh instead of showing the picture they kept. The fixed
 * addresses (`/og`, `/og/course/<slug>`) and any old version redirect to
 * the current one, uncached.
 */
import type { CourseKind, PublicCourse } from "@strongbysofie/backend/src/courses";

import {
  capitalized,
  courseDaysShort,
  courseStartShort,
  isSingleClass,
  singleClassDaysShort,
} from "@/lib/course-format";
import { isBookable, isListed } from "@/lib/course-spots";
import { closedOnceEnded } from "@/lib/public-courses";
import type { ShareImage } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { isLocale } from "@/paraglide/runtime";
import type { Locale } from "@/paraglide/runtime";

/** The build that draws the image (`vite.config.ts`): a new one is a new address. */
const BUILD = import.meta.env.VITE_SHARE_IMAGE_BUILD;

const INTL_LOCALE = {
  en: "en-GB",
  sv: "sv-SE",
} as const satisfies Record<Locale, string>;

/** The courses the home page's image lists by name; the rest are counted. */
const SHARE_IMAGE_MAX_COURSES = 3;

export const SHARE_IMAGE_WIDTH = 1200;
export const SHARE_IMAGE_HEIGHT = 630;

/** One course as an image draws it: every string already in the image's language. */
export type ShareCourse = {
  /** "Fullbokad", or `null` while a place can be booked. */
  readonly full: string | null;
  readonly kind: CourseKind;
  /** "Mammaträning". */
  readonly kindLabel: string;
  /** "Start 19 jan. · 6 veckor", or "Enstaka pass" for a single class. */
  readonly start: string;
  readonly title: string;
  /** "tis & tors 10:00", or "tis 29 dec. 18:00–19:15" for a single class. */
  readonly when: string;
};

/** The language an image is drawn in, and the day that decides which courses are over. */
export type ShareCardOptions = {
  readonly locale: Locale;
  /** `YYYY-MM-DD` in Stockholm. */
  readonly today: string;
};

/** The home page's image: the courses coming up, or Sofie's brand card with none. */
export type HomeShareCard = {
  readonly courses: ReadonlyArray<ShareCourse>;
  readonly locale: Locale;
  /** Courses coming up that the image has no room for. */
  readonly more: number;
};

/** A course's own image, for its booking page. */
export type CourseShareCard = {
  readonly course: ShareCourse;
  readonly locale: Locale;
  /** "från 960 kr", "150 kr" when it is the only one, or `null` for a course without a price. */
  readonly price: string | null;
};

const kindLabels = {
  mammatraning: m.course_kind_mammatraning,
  tjejtraning: m.course_kind_tjejtraning,
} as const satisfies Record<CourseKind, typeof m.course_kind_mammatraning>;

/**
 * `course` as an image draws it, in `locale`.
 *
 * @internal Exported for tests.
 */
export function shareCourse(course: PublicCourse, locale: Locale): ShareCourse {
  const date = m.course_starts({ date: courseStartShort(course, locale) }, { locale });
  // The days and time: "tis & tors 10:00" (each day's start when they
  // differ), or a single class's date with its whole time.
  const days = isSingleClass(course)
    ? singleClassDaysShort(course, locale)
    : courseDaysShort(course, locale);
  const [only, ...others] = course.sessions;
  const when =
    isSingleClass(course) && only !== undefined && others.length === 0
      ? `${days} ${only.startTime}–${only.endTime}`
      : `${days} ${[...new Set(course.sessions.map((each) => each.startTime))].join(" / ")}`.trim();
  return {
    full: isBookable(course) ? null : m.course_status_full({}, { locale }),
    kind: course.kind,
    kindLabel: kindLabels[course.kind]({}, { locale }),
    // A single class is named by its date already.
    start: isSingleClass(course)
      ? m.og_single_class({}, { locale })
      : `${date} · ${m.course_weeks({ weeks: course.weeks }, { locale })}`,
    // Without the emoji and symbols a title may have, which the image's fonts can't draw.
    title: course.title[locale]
      .normalize("NFKC")
      .replaceAll(/[^\p{Script=Latin}\p{Nd}\p{P}\p{Zs}\p{M}+&%]+/gu, "")
      .replaceAll(/\s+/g, " ")
      .trim(),
    when,
  };
}

/**
 * The courses coming up on `today`: open or full, and not over (a course
 * whose last class has passed is over whatever its status says). In the
 * order `courses.listPublic` gives them: earliest start first.
 */
export function upcomingCourses(courses: ReadonlyArray<PublicCourse>, today: string) {
  return courses.filter((course) => isListed(closedOnceEnded(course, today)));
}

/** The home page's image for these public courses on `today`. */
export function homeShareCard(
  courses: ReadonlyArray<PublicCourse>,
  opts: ShareCardOptions,
): HomeShareCard {
  const upcoming = upcomingCourses(courses, opts.today);
  return {
    courses: upcoming
      .slice(0, SHARE_IMAGE_MAX_COURSES)
      .map((course) => shareCourse(course, opts.locale)),
    locale: opts.locale,
    more: Math.max(0, upcoming.length - SHARE_IMAGE_MAX_COURSES),
  };
}

/** A course's own image, its state as on `today`. */
export function courseShareCard(course: PublicCourse, opts: ShareCardOptions): CourseShareCard {
  const lowest = course.prices.reduce<number | null>(
    (low, price) => (low === null || price.amountSek < low ? price.amountSek : low),
    null,
  );
  const shown = closedOnceEnded(course, opts.today);
  const drawn = shareCourse(shown, opts.locale);
  const price =
    lowest === null
      ? null
      : m
          .course_price(
            { amount: new Intl.NumberFormat(INTL_LOCALE[opts.locale]).format(lowest) },
            { locale: opts.locale },
          )
          // Non-breaking: "kr" never ends up alone on a line.
          .replaceAll(" ", "\u00A0");
  return {
    course: {
      ...drawn,
      // A finished round says so instead of offering a place.
      full:
        shown.status === "closed"
          ? m.course_status_closed({}, { locale: opts.locale })
          : drawn.full,
    },
    locale: opts.locale,
    price:
      price === null || course.prices.length === 1
        ? price
        : m.quick_book_from_price({ price }, { locale: opts.locale }),
  };
}

/** The version in an image's address: its language and a checksum of what it draws, and with what. */
export function shareImageVersion(card: HomeShareCard | CourseShareCard) {
  // Two 32-bit FNV-style lanes in base 36, as Is Baby Out Yet?'s images use.
  const source = JSON.stringify([BUILD, card]);
  let first = 0x81_1c_9d_c5;
  let second = 0x9e_37_79_b9;
  for (let index = 0; index < source.length; index++) {
    const code = source.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01_00_01_93);
    second = Math.imul(second ^ code, 0x85_eb_ca_6b);
  }
  return `${card.locale}-${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

/** The language an address's version names (`sv-1x2y3z`, or a bare `sv`), or `null`. */
export function shareImageLocale(version: string): Locale | null {
  const locale = /^([a-z]{2})(?:-[0-9a-z]+)?$/.exec(version)?.[1];
  return locale !== undefined && isLocale(locale) ? locale : null;
}

/** `/og/home/sv-1x2y3z`: the home page's image as it is now. */
export function homeShareImagePath(card: HomeShareCard) {
  return `/og/home/${shareImageVersion(card)}`;
}

/** `/og/course/mammatraning-var-2027/sv-1x2y3z`: a course's image as it is now. */
export function courseShareImagePath(slug: string, card: CourseShareCard) {
  return `/og/course/${encodeURIComponent(slug)}/${shareImageVersion(card)}`;
}

/** The home page's share image as its `<meta>` tags name it, in `opts.locale`. */
export function homeShareImage(
  courses: ReadonlyArray<PublicCourse>,
  opts: ShareCardOptions,
): ShareImage {
  const card = homeShareCard(courses, opts);
  return {
    alt:
      card.courses.length === 0
        ? m.home_share_image_alt({}, { locale: opts.locale })
        : m.og_home_alt_courses(
            { courses: card.courses.map((course) => course.title).join(", ") },
            { locale: opts.locale },
          ),
    path: homeShareImagePath(card),
  };
}

/** A course's page as search results and shared links show it. */
export type CourseShare = {
  readonly description: string;
  readonly image: ShareImage;
  readonly title: string;
};

/**
 * A course's page as search results and shared links show it, in
 * `opts.locale`. The description leads with the facts, since a result cuts
 * it short: when, how long and the price (or that it is full or over).
 */
export function courseShare(course: PublicCourse, opts: ShareCardOptions): CourseShare {
  const card = courseShareCard(course, opts);
  const title = course.title[opts.locale];
  const city = course.venue.city;
  const facts = [card.course.when, card.course.start, card.course.full ?? card.price]
    .filter((fact) => fact !== null)
    .join(" · ");
  return {
    description: `${capitalized(facts)}. ${course.summary[opts.locale].replaceAll(/\s+/g, " ").trim()}`,
    image: {
      alt: m.og_course_alt(
        { course: card.course.title, start: card.course.start, when: card.course.when },
        { locale: opts.locale },
      ),
      path: courseShareImagePath(course.slug, card),
    },
    title: title.toLowerCase().includes(city.toLowerCase())
      ? m.course_meta_title({ course: title }, { locale: opts.locale })
      : m.course_meta_title_city({ city, course: title }, { locale: opts.locale }),
  };
}
