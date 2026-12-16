/**
 * Pure rules behind the public studio pages: what a visitor can do with a
 * session or a course, how offerings group, and which week of the schedule
 * a date falls in. No React, no messages.
 */
import type {
  CourseBooking,
  PublicOffering,
  PublicSession,
  PublicStudio,
} from "@marvetta/backend/convex/publicDto";
import type { OfferingKind } from "@marvetta/backend/convex/validators";
import { cancellableUntil } from "@marvetta/backend/src/bookingRules";
import type { ThemeKey } from "@marvetta/backend/src/studioOptions";
import { addDays, startOfWeek, toLocalDate } from "@marvetta/backend/src/zonedTime";

import { themeTokens } from "@/lib/studio-theme";

/**
 * What the button on a session (or a course) does.
 *
 * - `book`, `waitlist`: open the booking step.
 * - `paused`: the studio has paused booking.
 * - `closed`: started, or a course's session (booked as the whole course).
 * - `cancelled`: the coach cancelled it.
 */
export type BookAction = "book" | "waitlist" | "paused" | "closed" | "cancelled";

/** A demo studio still opens the booking step: the step itself says it's a demo. */
function bookingOff(studio: Pick<PublicStudio, "booking">): boolean {
  return studio.booking === "paused";
}

/** What a visitor can do with one dated session. */
export function sessionAction(opts: {
  session: Pick<PublicSession, "availability" | "kind" | "waitlistOpen">;
  studio: Pick<PublicStudio, "booking">;
}): BookAction {
  const session = opts.session;
  if (session.availability === "cancelled") {
    return "cancelled";
  }
  if (session.availability === "started" || session.kind === "course") {
    return "closed";
  }
  if (bookingOff(opts.studio)) {
    return "paused";
  }
  if (session.availability === "full") {
    return session.waitlistOpen ? "waitlist" : "closed";
  }
  return "book";
}

/** What a visitor can do with a whole course. */
export function courseAction(opts: {
  course: CourseBooking;
  studio: Pick<PublicStudio, "booking">;
}): BookAction {
  const course = opts.course;
  if (course.availability === "cancelled") {
    return "cancelled";
  }
  if (course.availability === "started") {
    return "closed";
  }
  if (bookingOff(opts.studio)) {
    return "paused";
  }
  if (course.availability === "full") {
    return course.waitlistOpen ? "waitlist" : "closed";
  }
  return "book";
}

const KIND_ORDER = ["class", "course", "pt"] as const satisfies ReadonlyArray<OfferingKind>;

export type OfferingGroup = { kind: OfferingKind; offerings: Array<PublicOffering> };

/** A class's place in the week: Monday morning first. */
function weeklyKey(offering: PublicOffering): string {
  return offering.weekly ? `${offering.weekly.weekday}-${offering.weekly.startLocal}` : "9";
}

/**
 * Offerings as the page lists them: classes in weekday order, then courses
 * by start, then PT; kinds without any are left out.
 */
export function groupOfferings(offerings: ReadonlyArray<PublicOffering>): Array<OfferingGroup> {
  return KIND_ORDER.map((kind): OfferingGroup => ({
    kind,
    offerings: offerings
      .filter((offering) => offering.kind === kind)
      .toSorted((a, b) =>
        kind === "course"
          ? (a.course?.firstStartsAt ?? 0) - (b.course?.firstStartsAt ?? 0)
          : weeklyKey(a).localeCompare(weeklyKey(b)),
      ),
  })).filter((group) => group.offerings.length > 0);
}

/**
 * The next `count` drop-in and PT sessions that can still be booked or
 * queued for, soonest first. A course's sessions are booked as the course.
 */
export function upcomingSessions(opts: {
  count: number;
  days: ReadonlyArray<{ sessions: ReadonlyArray<PublicSession> }>;
}): Array<PublicSession> {
  return opts.days
    .flatMap((day) => day.sessions)
    .filter(
      (session) =>
        session.kind !== "course" &&
        (session.availability === "open" || session.availability === "full"),
    )
    .slice(0, opts.count);
}

/** How many weeks ahead the public schedule reaches (the backend's maximum). */
export const SCHEDULE_WEEKS = 6;

/** The Monday of `week` weeks after this one, on the studio's clock. */
export function scheduleWeekStart(opts: { now: number; timeZone: string; week: number }): string {
  const thisMonday = startOfWeek(toLocalDate(opts.now, opts.timeZone));
  return addDays({ date: thisMonday, days: opts.week * 7 });
}

/** The days of one schedule week (Monday to Sunday, local dates). */
export function weekDays<Day extends { localDate: string }>(opts: {
  days: ReadonlyArray<Day>;
  monday: string;
}): Array<Day> {
  const sunday = addDays({ date: opts.monday, days: 6 });
  return opts.days.filter((day) => day.localDate >= opts.monday && day.localDate <= sunday);
}

/** A week offset kept inside the schedule's reach (0 = this week). */
export function clampWeek(week: number): number {
  if (!Number.isInteger(week)) {
    return 0;
  }
  return Math.min(Math.max(week, 0), SCHEDULE_WEEKS - 1);
}

/** The ISO week number of a local date (Swedes say "vecka 51"). */
export function isoWeek(localDate: string): number {
  const date = new Date(`${localDate}T12:00:00Z`);
  // The Thursday of this week decides the year the week belongs to.
  const thursday = new Date(date);
  thursday.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7));
  const firstThursday = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 3 - ((firstThursday.getUTCDay() + 6) % 7));
  return 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
}

/**
 * The colour mode a studio theme paints in. Studio pages force it, so the
 * visitor's OS dark mode never greys out a light theme's inputs, and a dark
 * theme's controls (scrollbars, checkboxes) render dark.
 */
export function studioColorScheme(theme: ThemeKey): "dark" | "light" {
  return themeTokens(theme).scheme;
}

/**
 * Whether booking now lands inside the cancellation window of the first
 * session, so the client couldn't cancel it from the booking link: the
 * booking step says so before they book.
 */
export function isLateBooking(opts: {
  firstStartsAt: number;
  now: number;
  windowHours: number;
}): boolean {
  return (
    opts.now > cancellableUntil({ startsAt: opts.firstStartsAt, windowHours: opts.windowHours })
  );
}
