import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import { hasEnded, lastSessionDate } from "@strongbysofie/backend/src/courseRules";
import type { CourseDates, CourseFields } from "@strongbysofie/backend/src/courseRules";

import { dayLabel } from "@/lib/admin-bookings";
import { courseErrorMessage } from "@/lib/course-errors";
import { isSingleClass, priceLabel } from "@/lib/course-format";
import { spotsLabel } from "@/lib/course-spots";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** A course as the admin's lists show it (`courses.listAll`). */
export type AdminCourseSummary = Pick<
  CourseFields,
  | "kind"
  | "prices"
  | "sessions"
  | "slug"
  | "spotsPerSession"
  | "startDate"
  | "status"
  | "title"
  | "weeks"
> & { readonly _id: Id<"courses"> };

/**
 * How the admin orders and groups courses: what needs Sofie first (drafts),
 * then what is live (open, then full), then what is over. Every list and
 * course picker in the admin uses this one order.
 */

/** The groups, in the order the admin shows them. */
const COURSE_GROUPS = ["draft", "open", "full", "past"] as const;

/** Where a course stands for Sofie: to publish, live, full, or over. */
export type CourseGroup = (typeof COURSE_GROUPS)[number];

/** The places left on one session day (`bookings.counts`); `null` is no limit. */
export type DaySpots = { readonly id: string; readonly spotsLeft: number | null };

/** A course's bookings (`bookings.counts`): unpaid, paid, let in for free, and the places left on each day. */
export type CourseBookingCount = {
  readonly booked: number;
  readonly free: number;
  readonly paid: number;
  readonly sessions: ReadonlyArray<DaySpots>;
};

/** The count of a course `bookings.counts` has nothing for. */
export const NO_BOOKINGS: CourseBookingCount = { booked: 0, free: 0, paid: 0, sessions: [] };

/** "3 av 8 platser kvar", "Fullbokad", or no limit: the places of one day of a course. */
export function daySpotsLabel(
  course: Pick<AdminCourseSummary, "spotsPerSession">,
  day: { readonly id: string; readonly spots: ReadonlyArray<DaySpots> },
) {
  const counted = day.spots.find((spots) => spots.id === day.id);
  const spotsLeft = counted === undefined ? course.spotsPerSession : counted.spotsLeft;
  return (
    spotsLabel({ session: { spotsLeft }, spotsPerSession: course.spotsPerSession }) ??
    m.admin_overview_no_limit()
  );
}

/** What a course needs for its group: its status, its dates, and its id to find its places. */
export type GroupedCourseFields = CourseDates &
  Pick<CourseFields, "status"> & { readonly _id: string };

/** What decides a course's group besides the course itself. */
export type CourseGroupContext = {
  /** The places left on each day, by course id. A course missing here has none taken. */
  readonly spots: ReadonlyMap<string, ReadonlyArray<DaySpots>>;
  /** `YYYY-MM-DD`, in Stockholm. */
  readonly today: string;
};

/**
 * A draft is always a draft (it needs Sofie, even once its date has
 * passed). Otherwise a closed course, or one whose last class is before
 * today, is past; a course marked full, or with no place left on any of
 * its days, is full; the rest is open.
 *
 * @internal Exported for tests.
 */
export function courseGroup(course: GroupedCourseFields, context: CourseGroupContext): CourseGroup {
  if (course.status === "draft") {
    return "draft";
  }
  if (course.status === "closed" || hasEnded({ course, today: context.today })) {
    return "past";
  }
  const days = context.spots.get(course._id) ?? [];
  const noPlaceLeft = days.length > 0 && days.every((day) => day.spotsLeft === 0);
  return course.status === "full" || noPlaceLeft ? "full" : "open";
}

/** Full and past courses are shown quieter: nothing to do with them. */
export function isQuietGroup(group: CourseGroup) {
  return group === "full" || group === "past";
}

function endDate(course: GroupedCourseFields) {
  return lastSessionDate(course) ?? course.startDate;
}

/** One group's courses, in the order they are listed. */
export type CourseGroupEntry<T> = {
  readonly courses: ReadonlyArray<T>;
  readonly group: CourseGroup;
};

/**
 * The courses by group, groups in `COURSE_GROUPS` order and empty ones left
 * out. Drafts, open and full courses come soonest start first; past ones
 * most recently ended first.
 */
export function groupedCourses<T extends GroupedCourseFields>(
  courses: ReadonlyArray<T>,
  context: CourseGroupContext,
): Array<CourseGroupEntry<T>> {
  return COURSE_GROUPS.map((group): CourseGroupEntry<T> => {
    const inGroup = courses.filter((course) => courseGroup(course, context) === group);
    return {
      courses:
        group === "past"
          ? inGroup.toSorted((a, b) => endDate(b).localeCompare(endDate(a)))
          : inGroup.toSorted((a, b) => a.startDate.localeCompare(b.startDate)),
      group,
    };
  }).filter((entry) => entry.courses.length > 0);
}

/** The drafts, soonest start first: what the overview's to-do lists. */
export function draftsOf<T extends Pick<CourseFields, "startDate" | "status">>(
  courses: ReadonlyArray<T>,
) {
  return courses
    .filter((course) => course.status === "draft")
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate));
}

/** The courses in the admin's order, without the groups. */
export function orderedCourses<T extends GroupedCourseFields>(
  courses: ReadonlyArray<T>,
  context: CourseGroupContext,
) {
  return groupedCourses(courses, context).flatMap((entry) => entry.courses);
}

const groupHeadings = {
  draft: m.admin_course_group_draft,
  full: m.admin_course_group_full,
  open: m.admin_course_group_open,
  past: m.admin_course_group_past,
} as const satisfies Record<CourseGroup, () => string>;

/** "Utkast", "Öppna", "Fullbokade", "Avslutade": a group's heading. */
export function courseGroupHeading(group: CourseGroup) {
  return groupHeadings[group]();
}

/** Which courses the admin's course list shows: everything, or one part of it. */
export const COURSE_FILTERS = ["all", "upcoming", "draft", "past"] as const;

export type CourseFilter = (typeof COURSE_FILTERS)[number];

const filterGroups = {
  all: COURSE_GROUPS,
  draft: ["draft"],
  past: ["past"],
  upcoming: ["open", "full"],
} as const satisfies Record<CourseFilter, ReadonlyArray<CourseGroup>>;

/** Whether a group is shown under a filter. "Kommande" is what is live: open and full. */
export function filterShows(filter: CourseFilter, group: CourseGroup) {
  const groups: ReadonlyArray<CourseGroup> = filterGroups[filter];
  return groups.includes(group);
}

const filterLabels = {
  all: m.admin_courses_filter_all,
  draft: m.admin_courses_filter_draft,
  past: m.admin_courses_filter_past,
  upcoming: m.admin_courses_filter_upcoming,
} as const satisfies Record<CourseFilter, () => string>;

/** "Alla", "Kommande", "Utkast", "Avslutade". */
export function courseFilterLabel(filter: CourseFilter) {
  return filterLabels[filter]();
}

/**
 * When a course is, on one line: a single class by its date ("29 december
 * 2026"), a round by its start and length ("start 19 januari 2027 · 6 veckor").
 */
export function courseWhenLabel(course: Pick<CourseFields, "startDate" | "weeks">, locale: Locale) {
  const start = dayLabel(course.startDate, locale);
  return isSingleClass(course) ? start : m.admin_course_round_when({ start, weeks: course.weeks });
}

/** "960 kr · 1 650 kr": a course's prices, cheapest first. */
export function coursePricesLabel(course: Pick<CourseFields, "prices">, locale: Locale) {
  return course.prices
    .toSorted((a, b) => a.amountSek - b.amountSek)
    .map((price) => priceLabel(price.amountSek, locale))
    .join(" · ");
}

/** The courses to publish, and the mutation that sets one `open` (`courses.update`). */
export type PublishInput = {
  readonly ids: ReadonlyArray<Id<"courses">>;
  readonly publish: (id: Id<"courses">) => Promise<null>;
};

/**
 * Sets each course `open`, all at once. Those the backend accepts are
 * published even if another is refused; then it throws an `Error` saying
 * how many failed and why (the first refusal's problems, e.g. a date that
 * has passed).
 */
export async function publishCourses(input: PublishInput) {
  const results = await Promise.allSettled(input.ids.map((id) => input.publish(id)));
  const failed = results.flatMap((result) => (result.status === "rejected" ? [result] : []));
  const [first] = failed;
  if (first === undefined) {
    return;
  }
  const reason: unknown = first.reason;
  const problem = courseErrorMessage({
    error: reason instanceof Error ? reason : new Error(String(reason)),
    fallback: m.admin_publish_failed(),
  });
  throw new Error(
    input.ids.length === 1
      ? problem
      : m.admin_publish_some_failed({ failed: failed.length, problem, total: input.ids.length }),
  );
}
