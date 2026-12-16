import { startOfWeek } from "@marvetta/backend/src/zonedTime";
import { z } from "zod";

const VIEWS = ["week", "list", "past"] as const;
export type ScheduleView = (typeof VIEWS)[number];

function isView(value: string): value is ScheduleView {
  return VIEWS.some((view) => view === value);
}

/**
 * The schedule's URL state: which view (`week`, the upcoming `list`, or
 * `past` sessions) and, for the week view, which week (its Monday). A bad
 * value falls back instead of failing the page, so shared links survive.
 */
export const scheduleSearchSchema = z.object({
  view: z
    .string()
    .optional()
    .transform((value): ScheduleView => (value && isView(value) ? value : "week")),
  week: z
    .string()
    .optional()
    .transform((value) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined)),
});

export type ScheduleSearch = z.output<typeof scheduleSearchSchema>;

/** Search for the week view at the week a local date falls in. */
export function weekSearch(localDate: string): ScheduleSearch {
  return { view: "week", week: startOfWeek(localDate) };
}
