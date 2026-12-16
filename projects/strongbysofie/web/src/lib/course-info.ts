import type { CourseKind, Weekday } from "@strongbysofie/backend/src/courses";

import { m } from "@/paraglide/messages";

/**
 * What the home page says about each kind of course. It is written here, not
 * read from the backend: for now the page only informs, and booking happens
 * by writing to Sofie. Days, times, lengths and prices are those of the
 * rounds she ran in autumn 2026.
 */
export type CourseInfo = {
  readonly kind: CourseKind;
  readonly prices: ReadonlyArray<CourseInfoPrice>;
  readonly sessions: ReadonlyArray<CourseInfoSession>;
  readonly summary: () => string;
  readonly weeks: number;
};

type CourseInfoPrice = {
  readonly amountSek: number;
  readonly sessionsPerWeek: number;
};

type CourseInfoSession = {
  readonly endTime: string;
  /** Who the day is for, when it isn't everyone. */
  readonly note: (() => string) | null;
  readonly startTime: string;
  readonly weekday: Weekday;
};

export const COURSE_INFO: ReadonlyArray<CourseInfo> = [
  {
    kind: "mammatraning",
    prices: [
      { amountSek: 960, sessionsPerWeek: 1 },
      { amountSek: 1650, sessionsPerWeek: 2 },
    ],
    sessions: [
      { endTime: "11:00", note: m.home_note_mums_only, startTime: "10:00", weekday: 2 },
      { endTime: "11:00", note: m.home_note_dads, startTime: "10:00", weekday: 4 },
    ],
    summary: m.home_mamma_summary,
    weeks: 6,
  },
  {
    kind: "tjejtraning",
    prices: [{ amountSek: 1299, sessionsPerWeek: 1 }],
    sessions: [{ endTime: "11:45", note: null, startTime: "10:30", weekday: 7 }],
    summary: m.home_tjej_summary,
    weeks: 12,
  },
];
