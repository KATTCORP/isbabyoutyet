/**
 * What makes a course valid, shared by the Convex mutations (which enforce
 * it) and the admin form (which checks it before saving).
 */
import { firstSessionDate } from "./courses";
import type {
  CourseKind,
  CourseSession,
  PublicCourse,
  PublicCourseStatus,
  Weekday,
} from "./courses";

/** Every course status. Drafts are only seen by admins. */
export type CourseStatus = "draft" | PublicCourseStatus;

export const COURSE_STATUSES = [
  "draft",
  "open",
  "full",
  "closed",
] as const satisfies ReadonlyArray<CourseStatus>;

export const COURSE_KINDS = [
  "mammatraning",
  "tjejtraning",
] as const satisfies ReadonlyArray<CourseKind>;

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const satisfies ReadonlyArray<Weekday>;

/**
 * What an admin edits: a public course without its id and without the
 * counted `spotsLeft` on its sessions, any status, and the venue it is at
 * by id (a row of the `venues` table, `convex/venues.ts`) instead of the
 * venue itself, so editing a venue moves every course at it.
 */
export type CourseFields = Omit<PublicCourse, "id" | "sessions" | "status" | "venue"> & {
  readonly sessions: ReadonlyArray<CourseSession>;
  readonly status: CourseStatus;
  readonly venueId: string;
};

/** Lowercase words joined by single dashes, e.g. `mammatraning-var-2027`. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a new course's address is made from. */
export type CourseSlugSource = Pick<CourseFields, "startDate" | "title">;

/**
 * The address of a new course, from its Swedish title and the year it
 * starts: "Mammaträning vår" starting 2027-01-19 is `mammatraning-var-2027`.
 * Letters lose their accents (å and ä become a, ö becomes o), anything that
 * isn't a letter or a digit becomes a dash, and the year isn't added to a
 * title that already names it. A title without a letter or digit gives
 * `kurs`. Uniqueness needs the database: `courses.create` adds `-2`, `-3`, …
 */
export function courseSlug(source: CourseSlugSource) {
  const words = source.title.sv
    .normalize("NFKD")
    .replaceAll(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0);
  const year = /^\d{4}/.exec(source.startDate)?.[0];
  if (year !== undefined && !words.includes(year)) {
    words.push(year);
  }
  return words.length === 0 ? "kurs" : words.join("-");
}

/** 24-hour `HH:MM`. */
export const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date written `YYYY-MM-DD`. */
export function isIsoDate(value: string) {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Why a course can't be saved. The admin form shows each as a message. */
export const COURSE_PROBLEMS = [
  "PAST_COURSE_NOT_CLOSED",
  "PRICE_DUPLICATE",
  "PRICE_INVALID",
  "PRICES_EMPTY",
  "SESSION_ID_DUPLICATE",
  "SESSION_TIME_INVALID",
  "SESSIONS_EMPTY",
  "SLUG_INVALID",
  "SLUG_TAKEN",
  "SPOTS_INVALID",
  "START_DATE_INVALID",
  "TEXT_MISSING",
  "VENUE_MISSING",
  "WEEKS_INVALID",
] as const;

export type CourseProblem = (typeof COURSE_PROBLEMS)[number];

function isPositiveInteger(value: number) {
  return Number.isInteger(value) && value > 0;
}

function hasDuplicates<T>(values: ReadonlyArray<T>) {
  return new Set(values).size !== values.length;
}

/**
 * Every problem with `course`, in a stable order; empty when it can be saved.
 * Slug uniqueness and the venue need the database, so callers add
 * `SLUG_TAKEN` and `VENUE_MISSING` (no such venue) themselves.
 */
export function courseProblems(
  course: Omit<CourseFields, "venueId">,
): ReadonlyArray<CourseProblem> {
  const problems = new Set<CourseProblem>();
  if (!SLUG_PATTERN.test(course.slug)) {
    problems.add("SLUG_INVALID");
  }
  const texts = [course.title.sv, course.title.en, course.summary.sv, course.summary.en];
  if (texts.some((text) => text.trim().length === 0)) {
    problems.add("TEXT_MISSING");
  }
  if (!isIsoDate(course.startDate)) {
    problems.add("START_DATE_INVALID");
  }
  if (!isPositiveInteger(course.weeks)) {
    problems.add("WEEKS_INVALID");
  }
  if (course.spotsPerSession !== null && !isPositiveInteger(course.spotsPerSession)) {
    problems.add("SPOTS_INVALID");
  }
  if (course.sessions.length === 0) {
    problems.add("SESSIONS_EMPTY");
  }
  for (const session of course.sessions) {
    const timesValid = TIME_PATTERN.test(session.startTime) && TIME_PATTERN.test(session.endTime);
    if (!timesValid || session.startTime >= session.endTime) {
      problems.add("SESSION_TIME_INVALID");
    }
  }
  const sessionIds = course.sessions.map((session) => session.id);
  if (sessionIds.some((id) => id.trim().length === 0) || hasDuplicates(sessionIds)) {
    problems.add("SESSION_ID_DUPLICATE");
  }
  if (course.prices.length === 0) {
    problems.add("PRICES_EMPTY");
  }
  for (const price of course.prices) {
    if (
      !isPositiveInteger(price.sessionsPerWeek) ||
      !Number.isInteger(price.amountSek) ||
      price.amountSek < 0
    ) {
      problems.add("PRICE_INVALID");
    }
  }
  if (hasDuplicates(course.prices.map((price) => price.sessionsPerWeek))) {
    problems.add("PRICE_DUPLICATE");
  }
  return [...problems];
}

/** What says when a course meets: its start, its length and its days. */
export type CourseDates = Pick<CourseFields, "sessions" | "startDate" | "weeks">;

/**
 * The date (`YYYY-MM-DD`) of a course's last class: the latest of its
 * session days in its last week. `null` while the start date isn't a date,
 * the length isn't a whole number of weeks or it has no session day.
 */
export function lastSessionDate(course: CourseDates) {
  if (!isIsoDate(course.startDate) || !isPositiveInteger(course.weeks)) {
    return null;
  }
  const firsts = course.sessions.map((session) =>
    firstSessionDate({ startDate: course.startDate, weekday: session.weekday }),
  );
  const latestFirst = firsts.toSorted().at(-1);
  if (latestFirst === undefined) {
    return null;
  }
  const last = new Date(`${latestFirst}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() + (course.weeks - 1) * 7);
  return last.toISOString().slice(0, 10);
}

/** A course and the day it is in Stockholm (`stockholmDate`), to tell whether it is over. */
export type PastCourseInput = {
  readonly course: CourseDates & Pick<CourseFields, "status">;
  /** `YYYY-MM-DD`. */
  readonly today: string;
};

/** Whether the course's last class was before `today`: a round that is over. */
export function hasEnded(input: Pick<PastCourseInput, "today"> & { course: CourseDates }) {
  const last = lastSessionDate(input.course);
  return last !== null && last < input.today;
}

/**
 * A course that is already over may only be saved as `closed`: a record of
 * a past round (to keep, and to copy into the next one). Open, full or
 * draft, it would be a past course someone could try to book or publish.
 * A round that has started but not ended may stay open. Checked when a
 * course is created, and when an edit changes its status or dates
 * (`courses.ts`), never by `courseProblems`, so seeds and old rows are
 * untouched.
 */
export function pastCourseProblems(input: PastCourseInput): ReadonlyArray<CourseProblem> {
  return input.course.status !== "closed" && hasEnded(input) ? ["PAST_COURSE_NOT_CLOSED"] : [];
}
