import type { api } from "@strongbysofie/backend/convex/_generated/api";
import { TIME_PATTERN, WEEKDAYS, isIsoDate } from "@strongbysofie/backend/src/courseRules";
import type { CourseFields, CourseStatus } from "@strongbysofie/backend/src/courseRules";
import type { Id } from "@strongbysofie/backend/convex/_generated/dataModel";
import type {
  CourseKind,
  CourseVenue,
  Localized,
  PublicCourse,
  Weekday,
} from "@strongbysofie/backend/src/courses";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { FieldPath } from "react-hook-form";

import { m } from "@/paraglide/messages";

/**
 * What the admin's course form holds and how it becomes a course: the
 * values as the inputs hold them, sensible starting points (a blank round, a
 * single class, a copy of another course), what is wrong with them, and the
 * course they make. No React here, so every rule is tested on its own.
 */

/**
 * How Sofie thinks of what she is adding: a round of several weeks, or a
 * single class. To the backend a single class is a course of one week with
 * one session day; the form hides that.
 */
export type CourseFormat = "round" | "single";

/** What a saved form hands `courses.create` / `courses.update`. The address is the backend's to make. */
export type CourseInput = Omit<FunctionArgs<typeof api.courses.create>["course"], "slug">;

/** A venue the course can be at, as `venues.list` answers it. */
export type VenueOption = Pick<
  NonNullable<FunctionReturnType<typeof api.venues.list>>[number],
  "_id" | "address" | "city" | "isDefault" | "name"
>;

/** A course the form starts from: its fields, with its venue by id (`null`: the default). */
export type FormCourse = Omit<CourseFields, "venueId"> & {
  readonly venueId: Id<"venues"> | null;
};

/** One editable session day. An empty Swedish note means no note. */
export type SessionRow = {
  endTime: string;
  /** Never shown. Bookings point at it, so an existing day keeps its own. */
  id: string;
  /** Empty: the Swedish note is shown to English readers too. */
  noteEn: string;
  noteSv: string;
  startTime: string;
  weekday: Weekday;
};

/** As many prices as a week has days: `prices[0]` is for one day a week, `prices[1]` for two, … */
const PRICE_SLOTS = 7;

/** What the course form edits, as the inputs hold it. Numbers stay text until the form is saved. */
export type CourseFormValues = {
  format: CourseFormat;
  kind: CourseKind;
  /** By days a week, less one: `prices[0]` is the price for one day a week. Empty: can't be booked that way. */
  prices: Array<string>;
  sessions: Array<SessionRow>;
  /** Empty: no limit. */
  spotsPerSession: string;
  startDate: string;
  status: CourseStatus;
  /** Empty: the Swedish text is shown to English readers too. */
  summaryEn: string;
  summarySv: string;
  titleEn: string;
  titleSv: string;
  /** Which venue it is at; `null` is the default venue (`venues.ts`). */
  venueId: Id<"venues"> | null;
  weeks: string;
};

/** A new session's id: short, random, never shown. */
function newSessionId() {
  return crypto.randomUUID().slice(0, 8);
}

/** A new session day: an hour from ten, as most of Sofie's classes are. */
export function newSessionRow(weekday: Weekday): SessionRow {
  return {
    endTime: "11:00",
    id: newSessionId(),
    noteEn: "",
    noteSv: "",
    startTime: "10:00",
    weekday,
  };
}

function emptyPrices() {
  return Array.from({ length: PRICE_SLOTS }, () => "");
}

/**
 * A new course to fill in: a draft at the default venue, six weeks of
 * Tuesdays at ten, or a single class. Nothing is on the site until its
 * status says so.
 */
export function blankCourseFormValues(format: CourseFormat): CourseFormValues {
  return {
    format,
    kind: "mammatraning",
    prices: emptyPrices(),
    sessions: [newSessionRow(2)],
    spotsPerSession: "",
    startDate: "",
    status: "draft",
    summaryEn: "",
    summarySv: "",
    titleEn: "",
    titleSv: "",
    venueId: null,
    weeks: "6",
  };
}

/** The English text as the form shows it: empty when it only repeats the Swedish. */
function ownEnglish(text: { en: string; sv: string }) {
  return text.en === text.sv ? "" : text.en;
}

/** An existing course's values, to edit it. */
export function courseFormValues(course: FormCourse): CourseFormValues {
  const prices = emptyPrices();
  for (const price of course.prices) {
    if (price.sessionsPerWeek >= 1 && price.sessionsPerWeek <= PRICE_SLOTS) {
      prices[price.sessionsPerWeek - 1] = String(price.amountSek);
    }
  }
  return {
    format: course.weeks === 1 && course.sessions.length === 1 ? "single" : "round",
    kind: course.kind,
    prices,
    sessions: course.sessions.map((session) => ({
      endTime: session.endTime,
      id: session.id,
      noteEn: session.note ? ownEnglish(session.note) : "",
      noteSv: session.note?.sv ?? "",
      startTime: session.startTime,
      weekday: session.weekday,
    })),
    spotsPerSession: course.spotsPerSession === null ? "" : String(course.spotsPerSession),
    startDate: course.startDate,
    status: course.status,
    summaryEn: ownEnglish(course.summary),
    summarySv: course.summary.sv,
    titleEn: ownEnglish(course.title),
    titleSv: course.title.sv,
    venueId: course.venueId,
    weeks: String(course.weeks),
  };
}

/**
 * The next round of `course`: everything the same, as a draft, with the
 * start date left to pick. Its days get ids of their own.
 */
export function copiedCourseFormValues(course: FormCourse): CourseFormValues {
  const values = courseFormValues(course);
  return {
    ...values,
    sessions: values.sessions.map((session) => ({ ...session, id: newSessionId() })),
    startDate: "",
    status: "draft",
  };
}

/** The ISO weekday (1 = Monday) of a `YYYY-MM-DD` date, or `null` when it isn't a date. */
export function weekdayOfDate(isoDate: string): Weekday | null {
  if (!isIsoDate(isoDate)) {
    return null;
  }
  const day = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return WEEKDAYS[(day + 6) % 7] ?? null;
}

/** The first date on or after `isoDate` that falls on one of `weekdays`. */
export function firstDateOn(isoDate: string, weekdays: ReadonlyArray<Weekday>) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  for (let step = 0; step < 7; step++) {
    const candidate = date.toISOString().slice(0, 10);
    const weekday = weekdayOfDate(candidate);
    if (weekday !== null && weekdays.includes(weekday)) {
      return candidate;
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return isoDate;
}

function minutesOf(time: string) {
  const [hours = "0", minutes = "0"] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

/** A class whose start moves, and where it ended before. */
export type MovedStart = {
  readonly endTime: string;
  readonly newStartTime: string;
  readonly startTime: string;
};

/**
 * The end time that keeps a class as long as it was when its start moves:
 * 10:00–11:15 moved to 18:00 ends 19:15. `null` when a time isn't `HH:MM`
 * yet or the class would end after midnight; the end is then left alone.
 */
export function endTimeFollowing(moved: MovedStart) {
  const times = [moved.startTime, moved.endTime, moved.newStartTime];
  if (!times.every((time) => TIME_PATTERN.test(time))) {
    return null;
  }
  const length = minutesOf(moved.endTime) - minutesOf(moved.startTime);
  const end = minutesOf(moved.newStartTime) + length;
  if (length <= 0 || end >= 24 * 60) {
    return null;
  }
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}

/** The session days the form is about: all of them for a round, the one for a single class. */
export function activeSessions(values: Pick<CourseFormValues, "format" | "sessions">) {
  return values.format === "single" ? values.sessions.slice(0, 1) : values.sessions;
}

/**
 * A round's start date and its days disagree: it starts on a weekday the
 * course doesn't meet on. `null` when they agree, for a single class (its
 * date is its day), and while the date isn't one yet.
 */
export type StartDayMismatch = {
  /** The first date on or after the start that is one of the course's days. */
  readonly nextStartDate: string;
  readonly startWeekday: Weekday;
};

export function startDayMismatch(
  values: Pick<CourseFormValues, "format" | "sessions" | "startDate">,
): StartDayMismatch | null {
  const startWeekday = weekdayOfDate(values.startDate);
  const weekdays = values.sessions.map((session) => session.weekday);
  if (values.format === "single" || startWeekday === null || weekdays.includes(startWeekday)) {
    return null;
  }
  return { nextStartDate: firstDateOn(values.startDate, weekdays), startWeekday };
}

/** One thing wrong with the form, on the input it is about. */
export type CourseFormIssue = {
  readonly message: string;
  readonly path: FieldPath<CourseFormValues>;
};

const WHOLE_NUMBER = /^\d+$/;

function sessionIssues(values: CourseFormValues) {
  const issues: Array<CourseFormIssue> = [];
  for (const [index, session] of activeSessions(values).entries()) {
    const startValid = TIME_PATTERN.test(session.startTime);
    const endValid = TIME_PATTERN.test(session.endTime);
    if (!startValid) {
      issues.push({ message: m.admin_validation_time(), path: `sessions.${index}.startTime` });
    }
    if (!endValid) {
      issues.push({ message: m.admin_validation_time(), path: `sessions.${index}.endTime` });
    } else if (startValid && session.startTime >= session.endTime) {
      issues.push({
        message: m.admin_validation_end_after_start(),
        path: `sessions.${index}.endTime`,
      });
    }
    if (session.noteSv.trim() === "" && session.noteEn.trim() !== "") {
      issues.push({ message: m.admin_validation_note_swedish(), path: `sessions.${index}.noteSv` });
    }
  }
  return issues;
}

function priceIssues(values: CourseFormValues) {
  const issues: Array<CourseFormIssue> = [];
  const asked = values.prices.slice(0, activeSessions(values).length);
  for (const [index, price] of asked.entries()) {
    if (price.trim() !== "" && !WHOLE_NUMBER.test(price.trim())) {
      issues.push({ message: m.admin_validation_whole_number(), path: `prices.${index}` });
    }
  }
  if (asked.every((price) => price.trim() === "")) {
    issues.push({ message: m.admin_validation_price_missing(), path: "prices.0" });
  }
  return issues;
}

/**
 * Everything wrong with the form as it stands, in the order of its inputs,
 * so the first one is the first to fix. Empty when it can be saved.
 */
export function courseFormIssues(values: CourseFormValues): ReadonlyArray<CourseFormIssue> {
  const issues: Array<CourseFormIssue> = [];
  const required = ["titleSv", "summarySv"] as const satisfies ReadonlyArray<
    FieldPath<CourseFormValues>
  >;
  for (const path of required) {
    if (values[path].trim() === "") {
      issues.push({ message: m.admin_validation_required(), path });
    }
  }
  if (!isIsoDate(values.startDate)) {
    issues.push({ message: m.admin_problem_start_date_invalid(), path: "startDate" });
  } else if (startDayMismatch(values) !== null) {
    issues.push({ message: m.admin_validation_start_day(), path: "startDate" });
  }
  const weeks = values.weeks.trim();
  if (values.format === "round" && (!WHOLE_NUMBER.test(weeks) || Number(weeks) < 1)) {
    issues.push({ message: m.admin_problem_weeks_invalid(), path: "weeks" });
  }
  issues.push(...sessionIssues(values));
  const spots = values.spotsPerSession.trim();
  if (spots !== "" && (!WHOLE_NUMBER.test(spots) || Number(spots) < 1)) {
    issues.push({ message: m.admin_problem_spots_invalid(), path: "spotsPerSession" });
  }
  issues.push(...priceIssues(values));
  return issues;
}

/** Both languages of a text: English falls back to the Swedish when left empty. */
function localizedFrom(sv: string, en: string): Localized {
  const swedish = sv.trim();
  return { en: en.trim() === "" ? swedish : en.trim(), sv: swedish };
}

function numberOr(text: string, fallback: number) {
  return WHOLE_NUMBER.test(text.trim()) ? Number(text.trim()) : fallback;
}

/**
 * The course the form's values make. A single class is one week on the
 * weekday of its date; English left empty repeats the Swedish; only the
 * prices of the day counts the course's days allow are kept. Meant for
 * values without issues, but never throws, so the preview can use it too.
 */
export function courseInput(values: CourseFormValues): CourseInput {
  const single = values.format === "single";
  const dateWeekday = weekdayOfDate(values.startDate);
  const sessions = activeSessions(values).map((session) => ({
    endTime: session.endTime,
    id: session.id,
    note: session.noteSv.trim() === "" ? null : localizedFrom(session.noteSv, session.noteEn),
    startTime: session.startTime,
    weekday: single && dateWeekday !== null ? dateWeekday : session.weekday,
  }));
  const spots = values.spotsPerSession.trim();
  return {
    kind: values.kind,
    prices: values.prices
      .slice(0, sessions.length)
      .flatMap((price, index) =>
        WHOLE_NUMBER.test(price.trim())
          ? [{ amountSek: Number(price.trim()), sessionsPerWeek: index + 1 }]
          : [],
      ),
    sessions,
    spotsPerSession: spots === "" ? null : numberOr(spots, 0),
    startDate: values.startDate,
    status: values.status,
    summary: localizedFrom(values.summarySv, values.summaryEn),
    title: localizedFrom(values.titleSv, values.titleEn),
    venueId: values.venueId,
    weeks: single ? 1 : numberOr(values.weeks, 0),
  };
}

/**
 * The venue the form's choice means: the one it names, else the default.
 * `null` only while there is no venue at all.
 */
export function chosenVenue(
  venueId: Id<"venues"> | null,
  venues: ReadonlyArray<VenueOption>,
): VenueOption | null {
  return (
    venues.find((venue) => venue._id === venueId) ??
    venues.find((venue) => venue.isDefault) ??
    venues[0] ??
    null
  );
}

/** A venue as a course card shows it. */
function venueOf(venue: VenueOption): CourseVenue {
  return { address: venue.address, city: venue.city, name: venue.name };
}

/**
 * How the course will read on the site, for the preview beside the form:
 * the card as visitors see it while it is open and nobody has booked, at
 * the venue chosen. `null` until there is a start date to show, or while
 * there is no venue.
 */
export function previewCourse(
  values: CourseFormValues,
  venues: ReadonlyArray<VenueOption>,
): PublicCourse | null {
  const venue = chosenVenue(values.venueId, venues);
  if (!isIsoDate(values.startDate) || venue === null) {
    return null;
  }
  const { venueId: _chosen, ...course } = courseInput(values);
  return {
    ...course,
    id: "preview",
    sessions: course.sessions.map((session) => ({ ...session, spotsLeft: course.spotsPerSession })),
    slug: "preview",
    status: "open",
    venue: venueOf(venue),
    weeks: Math.max(course.weeks, 1),
  };
}
